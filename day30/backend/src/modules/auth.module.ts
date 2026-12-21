import {
  Module,Injectable,Controller,Post,Get,Body,
  UnauthorizedException,ConflictException,
} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {Throttle} from '@nestjs/throttler';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {IsEmail,IsString,MinLength,MaxLength,IsOptional,IsIn} from 'class-validator';
import {randomUUID} from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import {StoreService,UserRecord} from './store.service';
import {Public,CurrentUser,AuthUser,RoleCode} from '../common/security';
import {PiiSafeLogger} from '../common/pii-safe-logger';

export class RegisterDto {
  @ApiProperty({example:'Maya Engineer'})
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!:string;

  @ApiProperty({example:'maya@example.com'})
  @IsEmail()
  @MaxLength(120)
  email!:string;

  @ApiProperty({example:'Password123!'})
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!:string;

  @ApiProperty({example:'SE',enum:['SE','PE'],required:false})
  @IsOptional()
  @IsIn(['SE','PE'])
  role?:RoleCode;
}

export class LoginDto {
  @ApiProperty({example:'pm@example.com'})
  @IsEmail()
  email!:string;

  @ApiProperty({example:'Password123!'})
  @IsString()
  @MinLength(1)
  password!:string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  @MinLength(10)
  refreshToken!:string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly store:StoreService,
    private readonly jwtService:JwtService,
    private readonly logger:PiiSafeLogger,
  ) {}

  private toPublicUser(u:UserRecord):AuthUser{
    return {id:u.id,name:u.name,email:u.email,role:u.role};
  }

  private issueTokens(user:UserRecord){
    const jti=randomUUID();
    user.activeRefreshJti=jti;
    const accessToken=this.jwtService.sign(
      {sub:user.id,name:user.name,email:user.email,role:user.role,type:'access'},
      {expiresIn:'1h'},
    );
    const refreshToken=this.jwtService.sign(
      {sub:user.id,jti,type:'refresh'},
      {expiresIn:'7d'},
    );
    return {accessToken,refreshToken,user:this.toPublicUser(user)};
  }

  async register(dto:RegisterDto){
    const email=dto.email.trim().toLowerCase();
    if(this.store.users.some((u)=>u.email===email)){
      throw new ConflictException('Email is already registered');
    }
    const passwordHash=await bcrypt.hash(dto.password,10);
    // Self-registration is capped at SE or PE; elevated roles require admin provisioning
    const role:RoleCode=dto.role==='PE'?'PE':'SE';
    const user:UserRecord={
      id:randomUUID(),
      name:dto.name.trim(),
      email,
      passwordHash,
      role,
      activeRefreshJti:null,
    };
    this.store.users.push(user);
    this.logger.log(`Registered user ${email} (${role})`,'AuthService');
    return this.issueTokens(user);
  }

  async login(dto:LoginDto){
    const email=dto.email.trim().toLowerCase();
    const user=this.store.users.find((u)=>u.email===email);
    if(!user){
      throw new UnauthorizedException('Invalid email or password');
    }
    const ok=await bcrypt.compare(dto.password,user.passwordHash);
    if(!ok){
      throw new UnauthorizedException('Invalid email or password');
    }
    this.logger.log(`Login succeeded for ${email}`,'AuthService');
    return this.issueTokens(user);
  }

  refresh(dto:RefreshDto){
    let payload:{sub?:string;jti?:string;type?:string};
    try{
      payload=this.jwtService.verify(dto.refreshToken);
    }catch(e){
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    if(payload.type!=='refresh'||!payload.sub||!payload.jti){
      throw new UnauthorizedException('Invalid refresh token claims');
    }
    const user=this.store.users.find((u)=>u.id===payload.sub);
    if(!user||!user.activeRefreshJti){
      throw new UnauthorizedException('Session has been revoked');
    }
    // Reuse detection: if an old jti is replayed, revoke active session immediately
    if(user.activeRefreshJti!==payload.jti){
      user.activeRefreshJti=null;
      this.logger.warn(`Refresh token reuse detected for ${user.email}`,'AuthService');
      throw new UnauthorizedException('Refresh token reuse detected; please login again');
    }
    return this.issueTokens(user);
  }

  logout(userId:string){
    const user=this.store.users.find((u)=>u.id===userId);
    if(user) user.activeRefreshJti=null;
    return {loggedOut:true};
  }

  me(userId:string):AuthUser{
    const user=this.store.users.find((u)=>u.id===userId);
    if(!user) throw new UnauthorizedException('User not found');
    return this.toPublicUser(user);
  }
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth:AuthService) {}

  @Public()
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('register')
  @ApiOperation({summary:'Register a new SE/PE account'})
  register(@Body() dto:RegisterDto){
    return this.auth.register(dto);
  }

  @Public()
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('login')
  @ApiOperation({summary:'Authenticate and receive access + refresh JWTs'})
  login(@Body() dto:LoginDto){
    return this.auth.login(dto);
  }

  @Public()
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('refresh')
  @ApiOperation({summary:'Rotate refresh token and issue new access JWT'})
  refresh(@Body() dto:RefreshDto){
    return this.auth.refresh(dto);
  }

  @ApiBearerAuth()
  @Post('logout')
  @ApiOperation({summary:'Revoke active refresh token'})
  logout(@CurrentUser() user:AuthUser){
    return this.auth.logout(user.id);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({summary:'Verify current session and return authoritative server role'})
  me(@CurrentUser() user:AuthUser){
    return this.auth.me(user.id);
  }
}

@Module({
  controllers:[AuthController],
  providers:[AuthService],
  exports:[AuthService],
})
export class AuthModule {}
