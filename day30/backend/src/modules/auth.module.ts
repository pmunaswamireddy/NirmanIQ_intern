import {
  Module,Injectable,Controller,Post,Get,Body,HttpException,HttpStatus,
  UnauthorizedException,ConflictException,ForbiddenException,BadRequestException,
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

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  currentPassword!:string;

  @ApiProperty({example:'NewStrongPass1!'})
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword!:string;
}

export class SetupAdminDto {
  @ApiProperty({example:'Jordan Admin'})
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!:string;

  @ApiProperty({example:'admin@company.com'})
  @IsEmail()
  @MaxLength(120)
  email!:string;

  @ApiProperty({example:'StrongAdminPass1!'})
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!:string;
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
    this.store.persistUser(user);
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

  getPublicConfig(){
    return {
      needsSetup:this.store.users.length===0,
      demoMode:this.store.users.some((u)=>u.email==='sa@example.com')&&process.env.HIDE_DEMO_BUTTONS!=='true',
      maintenanceMode:this.store.settings.maintenanceMode,
      maintenanceMessage:this.store.settings.maintenanceMessage,
      allowSelfRegistration:this.store.settings.allowSelfRegistration,
      maxUploadMb:this.store.settings.maxUploadMb,
    };
  }

  async setupFirstAdmin(dto:SetupAdminDto){
    if(this.store.users.length>0){
      throw new ForbiddenException('Initial Super Admin setup has already been completed');
    }
    const email=dto.email.trim().toLowerCase();
    const passwordHash=await bcrypt.hash(dto.password,10);
    const user:UserRecord={
      id:randomUUID(),
      name:dto.name.trim(),
      email,
      passwordHash,
      role:'SA',
      active:true,
      activeRefreshJti:null,
      lastLoginAt:new Date().toISOString(),
      failedLogins:0,
      lockedUntil:null,
      createdAt:new Date().toISOString(),
    };
    this.store.users.push(user);
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:email,
      action:'Completed first-time Super Admin setup',
      towerName:null,
      floorNumber:null,
      status:'SETUP_COMPLETE',
    });
    this.logger.log(`First-time Super Admin created: ${email}`,'AuthService');
    return this.issueTokens(user);
  }

  async register(dto:RegisterDto){
    if(!this.store.settings.allowSelfRegistration){
      throw new ForbiddenException('Self-registration is currently disabled by Super Admin');
    }
    if(this.store.settings.maintenanceMode){
      throw new HttpException(this.store.settings.maintenanceMessage,HttpStatus.SERVICE_UNAVAILABLE);
    }
    const email=dto.email.trim().toLowerCase();
    if(this.store.users.some((u)=>u.email===email)){
      throw new ConflictException('Email is already registered');
    }
    const passwordHash=await bcrypt.hash(dto.password,10);
    // Self-registration is capped at SE or PE; elevated roles require SA provisioning
    const role:RoleCode=dto.role==='PE'?'PE':'SE';
    const user:UserRecord={
      id:randomUUID(),
      name:dto.name.trim(),
      email,
      passwordHash,
      role,
      active:true,
      activeRefreshJti:null,
      lastLoginAt:new Date().toISOString(),
      failedLogins:0,
      lockedUntil:null,
      createdAt:new Date().toISOString(),
    };
    this.store.users.push(user);
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:email,
      action:`Registered new ${role} account`,
      towerName:null,
      floorNumber:null,
      status:'REGISTERED',
    });
    this.logger.log(`Registered user ${email} (${role})`,'AuthService');
    return this.issueTokens(user);
  }

  async login(dto:LoginDto){
    const email=dto.email.trim().toLowerCase();
    const user=this.store.users.find((u)=>u.email===email);
    if(!user){
      throw new UnauthorizedException('Invalid email or password');
    }
    if(!user.active){
      throw new ForbiddenException('Account has been suspended by an administrator');
    }
    if(user.lockedUntil){
      if(new Date(user.lockedUntil).getTime()>Date.now()){
        throw new HttpException(
          'Account temporarily locked due to repeated failed logins. Contact Super Admin or retry later.',
          HttpStatus.LOCKED,
        );
      }
      // Lockout window expired; reset counter cleanly
      user.lockedUntil=null;
      user.failedLogins=0;
      this.store.persistUser(user);
    }
    const ok=await bcrypt.compare(dto.password,user.passwordHash);
    if(!ok){
      user.failedLogins=(user.failedLogins||0)+1;
      const threshold=Math.max(3,this.store.settings.lockoutThreshold||5);
      if(user.failedLogins>=threshold){
        user.lockedUntil=new Date(Date.now()+15*60*1000).toISOString();
        this.store.addActivity({
          actorEmail:email,
          action:`Account locked after ${user.failedLogins} failed login attempts`,
          towerName:null,
          floorNumber:null,
          status:'LOCKED',
        });
      }
      this.store.persistUser(user);
      throw new UnauthorizedException('Invalid email or password');
    }
    user.failedLogins=0;
    user.lockedUntil=null;
    user.lastLoginAt=new Date().toISOString();
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:email,
      action:`Signed in (${user.role})`,
      towerName:null,
      floorNumber:null,
      status:'LOGIN',
    });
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
    if(!user.active){
      user.activeRefreshJti=null;
      this.store.persistUser(user);
      throw new ForbiddenException('Account has been suspended by an administrator');
    }
    // Reuse detection: if an old jti is replayed, revoke active session immediately
    if(user.activeRefreshJti!==payload.jti){
      user.activeRefreshJti=null;
      this.store.persistUser(user);
      this.logger.warn(`Refresh token reuse detected for ${user.email}`,'AuthService');
      throw new UnauthorizedException('Refresh token reuse detected; please login again');
    }
    return this.issueTokens(user);
  }

  async changePassword(userId:string,dto:ChangePasswordDto){
    const user=this.store.users.find((u)=>u.id===userId);
    if(!user) throw new UnauthorizedException('User not found');
    const ok=await bcrypt.compare(dto.currentPassword,user.passwordHash);
    if(!ok) throw new BadRequestException('Current password is incorrect');
    if(dto.currentPassword===dto.newPassword){
      throw new BadRequestException('New password must be different from current password');
    }
    user.passwordHash=await bcrypt.hash(dto.newPassword,10);
    this.store.persistUser(user);
    this.store.addActivity({
      actorEmail:user.email,
      action:'Changed own account password',
      towerName:null,
      floorNumber:null,
      status:'PASSWORD_CHANGED',
    });
    return this.issueTokens(user);
  }

  logout(userId:string){
    const user=this.store.users.find((u)=>u.id===userId);
    if(user){
      user.activeRefreshJti=null;
      this.store.persistUser(user);
    }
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
  @Get('public-config')
  @ApiOperation({summary:'Public setup, demo-mode, maintenance, and registration flags for login screen'})
  publicConfig(){
    return this.auth.getPublicConfig();
  }

  @Public()
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('setup')
  @ApiOperation({summary:'One-time first Super Admin setup (only allowed when database has 0 users)'})
  setup(@Body() dto:SetupAdminDto){
    return this.auth.setupFirstAdmin(dto);
  }

  @Public()
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('register')
  @ApiOperation({summary:'Register a new SE/PE account (when enabled by Super Admin)'})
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
  @Post('change-password')
  @ApiOperation({summary:'Self-service password change (rotates active session)'})
  changePassword(@CurrentUser() user:AuthUser,@Body() dto:ChangePasswordDto){
    return this.auth.changePassword(user.id,dto);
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
