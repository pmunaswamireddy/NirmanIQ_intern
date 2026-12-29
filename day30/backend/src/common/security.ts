import {
  Injectable,CanActivate,ExecutionContext,UnauthorizedException,
  ForbiddenException,SetMetadata,createParamDecorator,
} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {JwtService} from '@nestjs/jwt';
import {StoreService} from '../modules/store.service';

export type RoleCode='SA'|'TA'|'PD'|'CXO'|'PM'|'PE'|'SE';

export const ROLE_RANK:Record<RoleCode,number>={
  SA:7,
  TA:6,
  PD:5,
  CXO:4,
  PM:3,
  PE:2,
  SE:1,
};

export interface AuthUser {
  id:string;
  name:string;
  email:string;
  role:RoleCode;
}

export const ROLES_KEY='roles';
export const PUBLIC_KEY='isPublic';

export const Roles=(...roles:RoleCode[])=>SetMetadata(ROLES_KEY,roles);
export const Public=()=>SetMetadata(PUBLIC_KEY,true);

export const CurrentUser=createParamDecorator((_data:unknown,ctx:ExecutionContext):AuthUser|undefined=>{
  return ctx.switchToHttp().getRequest().user;
});

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector:Reflector,
    private readonly jwtService:JwtService,
    private readonly store:StoreService,
  ) {}

  canActivate(ctx:ExecutionContext):boolean{
    const isPublic=this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY,[
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if(isPublic) return true;

    const req=ctx.switchToHttp().getRequest();
    const header=String(req.headers?.authorization||'');
    if(!header.startsWith('Bearer ')){
      throw new UnauthorizedException('Authentication token required');
    }

    const token=header.slice(7).trim();
    if(!token){
      throw new UnauthorizedException('Authentication token required');
    }

    let payload:Record<string,unknown>;
    try{
      payload=this.jwtService.verify(token) as Record<string,unknown>;
    }catch(e){
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    if(!payload||typeof payload.sub!=='string'||!ROLE_RANK[payload.role as RoleCode]){
      throw new UnauthorizedException('Invalid token claims');
    }
    if(payload.type==='refresh'){
      throw new UnauthorizedException('Refresh token cannot be used as access token');
    }
    if(payload.type==='sse'){
      throw new UnauthorizedException('Stream ticket cannot be used as access token');
    }

    // Check live user record so role edits, suspensions, or forced logouts take effect immediately
    const live=this.store.users.find((u)=>u.id===payload.sub);
    if(live){
      if(!live.active){
        throw new ForbiddenException('Account has been suspended by an administrator');
      }
      if(!live.activeRefreshJti){
        throw new UnauthorizedException('Session was revoked. Please sign in again.');
      }
      req.user={
        id:live.id,
        name:live.name,
        email:live.email,
        role:live.role,
      };
    }else{
      req.user={
        id:payload.sub,
        name:String(payload.name||''),
        email:String(payload.email||''),
        role:payload.role as RoleCode,
      };
    }
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector:Reflector) {}

  canActivate(ctx:ExecutionContext):boolean{
    const isPublic=this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY,[
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if(isPublic) return true;

    const required=this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY,[
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if(!required||required.length===0) return true;

    const user:AuthUser|undefined=ctx.switchToHttp().getRequest().user;
    const userRank=user?ROLE_RANK[user.role]||0:0;
    if(!userRank){
      throw new ForbiddenException('Missing or invalid user role');
    }

    const minRank=Math.min(...required.map((r)=>ROLE_RANK[r]));
    if(userRank<minRank){
      throw new ForbiddenException(`Role '${user!.role}' is not allowed to perform this action`);
    }
    return true;
  }
}
