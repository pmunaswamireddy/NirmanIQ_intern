import {Injectable,CanActivate,ExecutionContext,ForbiddenException,SetMetadata,createParamDecorator} from '@nestjs/common';
import {Reflector} from '@nestjs/core';

export type RoleCode='SA'|'TA'|'PD'|'CXO'|'PM'|'PE'|'SE';

// Hierarchical authority: SA > TA > PD > CXO > PM > PE > SE
export const ROLE_RANK:Record<RoleCode,number>={
  SA:7,
  TA:6,
  PD:5,
  CXO:4,
  PM:3,
  PE:2,
  SE:1,
};

export const ROLES_KEY='roles';
export const PUBLIC_KEY='isPublic';

export const Roles=(...roles:RoleCode[])=>SetMetadata(ROLES_KEY,roles);
export const Public=()=>SetMetadata(PUBLIC_KEY,true);

export const CurrentUser=createParamDecorator((_data:unknown,ctx:ExecutionContext)=>{
  const req=ctx.switchToHttp().getRequest();
  return req.user||{email:req.headers?.['x-user-email'],role:req.headers?.['x-role']};
});

export const CurrentTenant=createParamDecorator((_data:unknown,ctx:ExecutionContext)=>{
  return ctx.switchToHttp().getRequest().tenantId;
});

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector:Reflector) {}

  canActivate(context:ExecutionContext):boolean{
    const isPublic=this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY,[
      context.getHandler(),
      context.getClass(),
    ]);
    if(isPublic) return true;

    const required=this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY,[
      context.getHandler(),
      context.getClass(),
    ]);
    if(!required||required.length===0) return true;

    const req=context.switchToHttp().getRequest();
    const userRole=String(req.user?.role||req.headers?.['x-role']||'').toUpperCase() as RoleCode;
    const userRank=ROLE_RANK[userRole]||0;
    if(userRank===0){
      throw new ForbiddenException('Missing or invalid user role');
    }

    // User passes if their rank >= minimum required rank
    const minRequired=Math.min(...required.map((r)=>ROLE_RANK[r]));
    if(userRank<minRequired){
      throw new ForbiddenException(`Role '${userRole}' requires at least '${required.join(' or ')}'`);
    }
    return true;
  }
}
