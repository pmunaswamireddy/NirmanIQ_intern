import {
  Module,Injectable,Controller,Get,Post,Put,Patch,Delete,Param,Body,Query,Headers,
  UseGuards,CanActivate,ExecutionContext,UnauthorizedException,ForbiddenException,
  NotFoundException,BadRequestException,ConflictException,SetMetadata,OnModuleInit,
} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import {JwtModule,JwtService} from '@nestjs/jwt';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';

const JWT_SECRET=process.env.JWT_SECRET||'day25-friday-demo-secret';
const MINIO_URL=`http://${process.env.MINIO_HOST||'localhost'}:${process.env.MINIO_PORT||9000}/buildtrack-uploads`;

export const ROLES_KEY='roles';
export const Roles=(...roles:string[])=>SetMetadata(ROLES_KEY,roles);

@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt:JwtService) {}

  canActivate(ctx:ExecutionContext):boolean{
    const req=ctx.switchToHttp().getRequest();
    const auth=req.headers?.authorization||'';
    if(!auth.startsWith('Bearer ')) throw new UnauthorizedException('Missing Bearer token');
    try{
      req.user=this.jwt.verify(auth.slice(7));
      return true;
    }catch(e){
      throw new UnauthorizedException('Invalid JWT token');
    }
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector:Reflector) {}

  canActivate(ctx:ExecutionContext):boolean{
    const required=this.reflector.getAllAndOverride<string[]>(ROLES_KEY,[ctx.getHandler(),ctx.getClass()]);
    if(!required||required.length===0) return true;
    const user=ctx.switchToHttp().getRequest().user;
    if(!user||!required.includes(user.role)) throw new ForbiddenException('PM role required');
    return true;
  }
}

@Injectable()
export class DemoStoreService implements OnModuleInit {
  private pool:Pool|null=null;
  private dbConnected=false;
  private projects=[
    {id:1,name:'Skyline Heights',status:'ACTIVE',createdAt:new Date().toISOString()},
    {id:2,name:'Metro Plaza',status:'ACTIVE',createdAt:new Date().toISOString()},
  ];
  private nextId=3;
  private uploads=new Map<string,{id:string;projectId:string;filename:string;totalSize:number;offset:number;status:string;url:string;thumbnailUrl?:string}>();

  async onModuleInit(){
    if(!process.env.DB_HOST) return;
    try{
      this.pool=new Pool({
        host:process.env.DB_HOST,
        port:Number(process.env.DB_PORT||5432),
        user:process.env.DB_USER||'buildtrack_user',
        password:process.env.DB_PASSWORD||'secretpassword',
        database:process.env.DB_NAME||'buildtrack_db',
        connectionTimeoutMillis:1500,
      });
      await this.pool.query('SELECT 1');
      this.dbConnected=true;
    }catch(e){
      this.pool=null;
      this.dbConnected=false;
    }
  }

  async listProjects(page:number=1,limit:number=10,search?:string){
    let rows=this.projects;
    if(this.dbConnected&&this.pool){
      const res=await this.pool.query('SELECT id, name, status, created_at as "createdAt" FROM projects ORDER BY id DESC');
      rows=res.rows;
    }
    if(search){
      const q=search.toLowerCase();
      rows=rows.filter((p)=>p.name.toLowerCase().includes(q));
    }
    const total=rows.length;
    const start=(page-1)*limit;
    return {
      data:rows.slice(start,start+limit),
      pagination:{total,page,limit,totalPages:Math.ceil(total/limit)||1},
      storage:this.dbConnected?'postgres':'memory',
    };
  }

  async createProject(name:string,status:string='ACTIVE'){
    if(!name||name.trim().length<3) throw new BadRequestException('Project name must be at least 3 chars');
    if(this.dbConnected&&this.pool){
      const res=await this.pool.query(
        'INSERT INTO projects (name, status) VALUES ($1, $2) RETURNING id, name, status, created_at as "createdAt"',
        [name.trim(),status],
      );
      return res.rows[0];
    }
    const item={id:this.nextId++,name:name.trim(),status,createdAt:new Date().toISOString()};
    this.projects.unshift(item);
    return item;
  }

  async updateProject(id:number,name?:string,status?:string){
    if(this.dbConnected&&this.pool){
      const res=await this.pool.query(
        'UPDATE projects SET name=COALESCE($1,name), status=COALESCE($2,status) WHERE id=$3 RETURNING id, name, status, created_at as "createdAt"',
        [name||null,status||null,id],
      );
      if(!res.rows[0]) throw new NotFoundException('Project not found');
      return res.rows[0];
    }
    const item=this.projects.find((p)=>p.id===id);
    if(!item) throw new NotFoundException('Project not found');
    if(name) item.name=name;
    if(status) item.status=status;
    return item;
  }

  async deleteProject(id:number){
    if(this.dbConnected&&this.pool){
      const res=await this.pool.query('DELETE FROM projects WHERE id=$1',[id]);
      if(!res.rowCount) throw new NotFoundException('Project not found');
      return {deleted:true};
    }
    const idx=this.projects.findIndex((p)=>p.id===id);
    if(idx===-1) throw new NotFoundException('Project not found');
    this.projects.splice(idx,1);
    return {deleted:true};
  }

  startUpload(projectId:string,filename:string,mimeType:string,sizeBytes:number){
    if(!['image/jpeg','image/png','video/mp4','application/pdf'].includes(mimeType)){
      throw new BadRequestException('Unsupported MIME type');
    }
    const id=randomUUID();
    const rec={
      id,
      projectId,
      filename,
      totalSize:sizeBytes,
      offset:0,
      status:'uploading',
      url:`${MINIO_URL}/${projectId}/${id}-${filename}`,
    };
    this.uploads.set(id,rec);
    return rec;
  }

  patchUpload(uploadId:string,offset:number,chunkLen:number){
    const rec=this.uploads.get(uploadId);
    if(!rec) throw new NotFoundException('Upload session not found');
    if(offset!==rec.offset) throw new ConflictException('Upload-Offset mismatch');
    rec.offset+=chunkLen;

    // When all chunks arrive, enqueue BullMQ-style background job -> marks processed
    if(rec.offset>=rec.totalSize){
      rec.status='uploaded';
      setTimeout(()=>{
        rec.status='processed';
        rec.thumbnailUrl=`${MINIO_URL}/thumbs/${rec.id}.jpg`;
      },25);
    }
    return rec;
  }

  getUpload(uploadId:string){
    const rec=this.uploads.get(uploadId);
    if(!rec) throw new NotFoundException('Upload not found');
    return rec;
  }
}

@Controller()
export class DemoController {
  constructor(
    private readonly jwt:JwtService,
    private readonly store:DemoStoreService,
  ) {}

  @Post('auth/login')
  login(@Body() body:{email:string;password:string}){
    const role=body.email==='pm@example.com'?'PM':body.email==='se@example.com'?'SE':null;
    if(!role||body.password!=='Password123!') throw new UnauthorizedException('Invalid credentials');
    const accessToken=this.jwt.sign({email:body.email,role});
    return {accessToken,user:{email:body.email,role}};
  }

  @Get('projects')
  @UseGuards(JwtGuard)
  list(@Query('page') page='1',@Query('limit') limit='10',@Query('search') search?:string){
    return this.store.listProjects(Number(page)||1,Number(limit)||10,search);
  }

  @Post('projects')
  @UseGuards(JwtGuard,RolesGuard)
  @Roles('PM')
  create(@Body() body:{name:string;status?:string}){
    return this.store.createProject(body.name,body.status);
  }

  @Put('projects/:id')
  @UseGuards(JwtGuard,RolesGuard)
  @Roles('PM')
  update(@Param('id') id:string,@Body() body:{name?:string;status?:string}){
    return this.store.updateProject(Number(id),body.name,body.status);
  }

  @Delete('projects/:id')
  @UseGuards(JwtGuard,RolesGuard)
  @Roles('PM')
  remove(@Param('id') id:string){
    return this.store.deleteProject(Number(id));
  }

  @Post('projects/:id/evidence/upload')
  @UseGuards(JwtGuard)
  startUpload(@Param('id') id:string,@Body() body:{filename:string;mimeType:string;sizeBytes:number}){
    return this.store.startUpload(id,body.filename,body.mimeType,body.sizeBytes);
  }

  @Patch('projects/:id/evidence/upload/:uploadId')
  @UseGuards(JwtGuard)
  patchUpload(
    @Param('uploadId') uploadId:string,
    @Headers('upload-offset') offset='0',
    @Body() body:{chunkText?:string},
  ){
    return this.store.patchUpload(uploadId,Number(offset),(body.chunkText||'').length);
  }

  @Get('uploads/:uploadId')
  @UseGuards(JwtGuard)
  getUpload(@Param('uploadId') uploadId:string){
    return this.store.getUpload(uploadId);
  }
}

@Module({
  imports:[JwtModule.register({secret:JWT_SECRET,signOptions:{expiresIn:'1d'}})],
  controllers:[DemoController],
  providers:[DemoStoreService,JwtGuard,RolesGuard],
})
export class DemoModule {}
