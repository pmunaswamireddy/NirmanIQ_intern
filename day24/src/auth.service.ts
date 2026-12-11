import {Injectable,ConflictException,UnauthorizedException} from '@nestjs/common';
import {JwtService} from '@nestjs/jwt';
import {randomUUID} from 'node:crypto';
import * as bcrypt from 'bcrypt';

export interface AuthUserRecord {
  id:string;
  email:string;
  passwordHash:string;
  role:string;
  activeRefreshJti:string|null;
}

export const USER_REPO='USER_REPO';

export interface UserRepository {
  findByEmail(email:string):Promise<AuthUserRecord|null>;
  save(user:AuthUserRecord):Promise<AuthUserRecord>;
}

@Injectable()
export class InMemoryUserRepo implements UserRepository {
  private users=new Map<string,AuthUserRecord>();

  async findByEmail(email:string){
    return this.users.get(email)||null;
  }

  async save(user:AuthUserRecord){
    this.users.set(user.email,user);
    return user;
  }
}

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService:JwtService,
    private readonly users:InMemoryUserRepo,
  ) {}

  async register(email:string,password:string,role:string='SE'){
    const existing=await this.users.findByEmail(email);
    if(existing) throw new ConflictException('Email already registered');

    const passwordHash=await bcrypt.hash(password,10);
    const jti=randomUUID();
    const user:AuthUserRecord={id:randomUUID(),email,passwordHash,role,activeRefreshJti:jti};
    await this.users.save(user);
    return this.issueTokens(user,jti);
  }

  async login(email:string,password:string){
    const user=await this.users.findByEmail(email);
    if(!user) throw new UnauthorizedException('User not found');

    const valid=await bcrypt.compare(password,user.passwordHash);
    if(!valid) throw new UnauthorizedException('Invalid credentials');

    const jti=randomUUID();
    user.activeRefreshJti=jti;
    await this.users.save(user);
    return this.issueTokens(user,jti);
  }

  async refreshToken(token:string){
    let payload:{sub:string;email:string;role:string;jti?:string;type?:string};
    try{
      payload=this.jwtService.verify(token);
    }catch(e){
      throw new UnauthorizedException('Refresh token invalid or expired');
    }

    const user=await this.users.findByEmail(payload.email);
    if(!user||!payload.jti||user.activeRefreshJti!==payload.jti){
      // Reuse detection: revoke active session immediately
      if(user){
        user.activeRefreshJti=null;
        await this.users.save(user);
      }
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    const nextJti=randomUUID();
    user.activeRefreshJti=nextJti;
    await this.users.save(user);
    return this.issueTokens(user,nextJti);
  }

  private issueTokens(user:AuthUserRecord,jti:string){
    const accessToken=this.jwtService.sign({sub:user.id,email:user.email,role:user.role},{expiresIn:'1h'});
    const refreshToken=this.jwtService.sign({sub:user.id,email:user.email,role:user.role,jti,type:'refresh'},{expiresIn:'7d'});
    return {accessToken,refreshToken,user:{id:user.id,email:user.email,role:user.role}};
  }
}
