import {
  Controller,Get,Post,Put,Delete,Param,Body,UseGuards,CanActivate,ExecutionContext,
  UnauthorizedException,ForbiddenException,SetMetadata,Injectable,
} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {JwtService} from '@nestjs/jwt';
import {ProjectService,CreateProjectDto,UpdateProjectDto} from './project.service';

export const ROLES_KEY='roles';
export const Roles=(...roles:string[])=>SetMetadata(ROLES_KEY,roles);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwtService:JwtService) {}

  canActivate(context:ExecutionContext):boolean{
    const req=context.switchToHttp().getRequest();
    const header=req.headers?.authorization||'';
    if(!header.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token');
    try{
      req.user=this.jwtService.verify(header.slice(7));
      return true;
    }catch(e){
      throw new UnauthorizedException('Invalid token');
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector:Reflector) {}

  canActivate(context:ExecutionContext):boolean{
    const required=this.reflector.getAllAndOverride<string[]>(ROLES_KEY,[
      context.getHandler(),
      context.getClass(),
    ]);
    if(!required||required.length===0) return true;
    const user=context.switchToHttp().getRequest().user;
    if(!user||!required.includes(user.role)){
      throw new ForbiddenException('Insufficient role permissions');
    }
    return true;
  }
}

@Controller('projects')
@UseGuards(JwtAuthGuard,RolesGuard)
export class ProjectController {
  constructor(private readonly projects:ProjectService) {}

  @Get()
  findAll(){
    return this.projects.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id:string){
    return this.projects.findOne(id);
  }

  @Post()
  @Roles('PM')
  create(@Body() dto:CreateProjectDto){
    return this.projects.create(dto);
  }

  @Put(':id')
  @Roles('PM')
  update(@Param('id') id:string,@Body() dto:UpdateProjectDto){
    return this.projects.update(id,dto);
  }

  @Delete(':id')
  @Roles('PM')
  remove(@Param('id') id:string){
    return this.projects.delete(id);
  }
}
