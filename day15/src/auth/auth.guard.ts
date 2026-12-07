import {Injectable,CanActivate,ExecutionContext,ForbiddenException,SetMetadata} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {AuthGuard} from '@nestjs/passport';

export enum Role {
  PM='PM',
  SE='SE',
}

export const ROLES_KEY='roles';
export const Roles=(...roles:Role[])=>SetMetadata(ROLES_KEY,roles);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector:Reflector) {}

  canActivate(context:ExecutionContext):boolean{
    const required=this.reflector.getAllAndOverride<Role[]>(ROLES_KEY,[
      context.getHandler(),
      context.getClass(),
    ]);
    if(!required||required.length===0) return true;

    const {user}=context.switchToHttp().getRequest();
    if(!user?.role) throw new ForbiddenException('Missing user role');

    const role=String(user.role).toUpperCase();
    const ok=required.some((r)=>r===role||(r===Role.PM&&role==='PROJECT_MANAGER')||(r===Role.SE&&role==='SITE_ENGINEER'));
    if(!ok) throw new ForbiddenException(`Role '${user.role}' cannot access this endpoint`);
    return true;
  }
}
