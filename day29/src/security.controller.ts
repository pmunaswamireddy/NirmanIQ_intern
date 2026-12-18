import {Controller,Get,Post,Body,Query} from '@nestjs/common';
import {Throttle} from '@nestjs/throttler';
import {IsString,MinLength,IsEmail} from 'class-validator';

export class LoginInputDto {
  @IsEmail()
  email!:string;

  @IsString()
  @MinLength(8)
  password!:string;
}

export class CreateProjectSafeDto {
  @IsString()
  @MinLength(3)
  name!:string;
}

// Escape raw HTML characters to defend against Stored/Reflected XSS
export function escapeHtml(raw:string):string{
  return raw
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}

// Demonstrates parameterized SQL separation vs dangerous string interpolation
export function buildSafeProjectLookup(name:string){
  return {
    sql:'SELECT id, name, status FROM projects WHERE name = $1',
    params:[name],
  };
}

@Controller()
export class SecurityController {
  private projects=[{id:'p1',name:'Skyline Heights'}];

  // Auth group: strict 5 requests/minute
  @Throttle({default:{limit:5,ttl:60000}})
  @Post('auth/login')
  login(@Body() dto:LoginInputDto){
    return {authenticated:true,email:dto.email,rateLimit:'5/min'};
  }

  // Standard API group: 100 requests/minute
  @Throttle({default:{limit:100,ttl:60000}})
  @Get('projects')
  listProjects(){
    return {data:this.projects,rateLimit:'100/min'};
  }

  // Mass-assignment protected by ValidationPipe whitelist + forbidNonWhitelisted
  @Throttle({default:{limit:100,ttl:60000}})
  @Post('projects')
  createProject(@Body() dto:CreateProjectSafeDto){
    const safeName=escapeHtml(dto.name.trim());
    const item={id:`p-${Date.now()}`,name:safeName};
    this.projects.push(item);
    return item;
  }

  // Uploads group: 50 requests/minute
  @Throttle({default:{limit:50,ttl:60000}})
  @Post('uploads')
  uploadEvidence(@Body() body:{filename?:string}){
    return {accepted:true,filename:escapeHtml(body?.filename||'file.jpg'),rateLimit:'50/min'};
  }

  @Get('security/sql-demo')
  sqlDemo(@Query('name') name:string='Skyline Heights'){
    return {
      vulnerablePattern:`SELECT * FROM projects WHERE name = '${name}'`,
      safeParameterized:buildSafeProjectLookup(name),
    };
  }
}
