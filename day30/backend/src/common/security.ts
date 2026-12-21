import {
  Injectable,CanActivate,ExecutionContext,UnauthorizedException,
  ForbiddenException,SetMetadata,createParamDecorator,
} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {JwtService} from '@nestjs/jwt';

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

    try{
      const payload=this.jwtService.verify(token);
      if(!payload||typeof payload.sub!=='string'||!ROLE_RANK[payload.role as RoleCode]){
        throw new UnauthorizedException('Invalid token claims');
      }
      if(payload.type==='refresh'){
        throw new UnauthorizedException('Refresh token cannot be used as access token');
      }
      req.user={
        id:payload.sub,
        name:String(payload.name||''),
        email:String(payload.email||''),
        role:payload.role as RoleCode,
      };
      return true;
    }catch(e){
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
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
