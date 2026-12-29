import {
  Module,Injectable,OnModuleInit,OnModuleDestroy,Controller,Post,Patch,Get,
  Param,Body,Headers,Res,BadRequestException,NotFoundException,
} from '@nestjs/common';
import {EventEmitter2} from '@nestjs/event-emitter';
import {Throttle} from '@nestjs/throttler';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {IsString,IsInt,Min,Max,IsIn,MaxLength,IsOptional} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import * as path from 'node:path';
import type {Response} from 'express';
import {StoreService,UploadRecord} from './store.service';
import {RedisService} from './redis.service';
import {MinioService} from './minio.service';
import {RealtimeService} from './realtime.module';
import {Roles,CurrentUser,AuthUser} from '../common/security';
import {sanitizeFilename} from '../common/http-infra';

export const FILE_QUEUE_KEY='queue:file-processing';
export const JOBS_PROCESSED_KEY='jobs:processed';

const MAX_EVIDENCE_BYTES=10*1024*1024;
const ALLOWED_MIME:Record<'video'|'evidence',string[]>={
  video:['video/mp4','video/webm'],
  evidence:['image/jpeg','image/png','application/pdf'],
};
const ALLOWED_EXT:Record<'video'|'evidence',string[]>={
  video:['.mp4','.webm'],
  evidence:['.jpg','.jpeg','.png','.pdf'],
};

export class InitUploadDto {
  @ApiProperty({example:'floor-3-pour.jpg'})
  @IsString()
  @MaxLength(180)
  filename!:string;

  @ApiProperty({example:'image/jpeg'})
  @IsString()
  @MaxLength(80)
  mimeType!:string;

  @ApiProperty({enum:['video','evidence']})
  @IsIn(['video','evidence'])
  kind!:'video'|'evidence';

  @ApiProperty({example:2048})
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(100*1024*1024)
  totalSize!:number;
}

export class UploadChunkDto {
  @ApiProperty({example:1024})
  @Type(()=>Number)
  @IsInt()
  @Min(1)
  @Max(100*1024*1024)
  chunkSize!:number;

  @ApiProperty({required:false,description:'Base64-encoded binary bytes for this chunk'})
  @IsOptional()
  @IsString()
  @MaxLength(4*1024*1024)
  chunkBase64?:string;
}

function objectKeyFor(rec:Pick<UploadRecord,'id'|'projectId'|'filename'>):string{
  return `${rec.projectId}/${rec.id}-${rec.filename}`;
}

const BASE64_RE=/^[A-Za-z0-9+/]*={0,2}$/;

// Verify actual file header signature (prevents renaming .exe/.html to .jpg/.pdf)
export function matchesMagicBytes(mimeType:string,buf:Buffer):boolean{
  if(mimeType==='image/jpeg'){
    return buf.length>=3&&buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff;
  }
  if(mimeType==='image/png'){
    return buf.length>=8&&buf[0]===0x89&&buf[1]===0x50&&buf[2]===0x4e&&buf[3]===0x47
      &&buf[4]===0x0d&&buf[5]===0x0a&&buf[6]===0x1a&&buf[7]===0x0a;
  }
  if(mimeType==='application/pdf'){
    return buf.length>=5&&buf.subarray(0,5).toString('ascii')==='%PDF-';
  }
  if(mimeType==='video/mp4'){
    return buf.length>=8&&buf.subarray(4,8).toString('ascii')==='ftyp';
  }
  if(mimeType==='video/webm'){
    return buf.length>=4&&buf[0]===0x1a&&buf[1]===0x45&&buf[2]===0xdf&&buf[3]===0xa3;
  }
  return false;
}

@Injectable()
export class UploadsService implements OnModuleInit,OnModuleDestroy {
  private readonly chunkDelayMs:number;
  private readonly chunkBuffers=new Map<string,Buffer[]>();
  private workerTimer:NodeJS.Timeout|null=null;
  private polling=false;
  private localProcessedCount=0;

  constructor(
    private readonly store:StoreService,
    private readonly redis:RedisService,
    private readonly minio:MinioService,
    private readonly events:EventEmitter2,
    private readonly realtime:RealtimeService,
  ) {
    this.chunkDelayMs=process.env.NODE_ENV==='test'?5:40;
  }

  onModuleInit(){
    if(process.env.NODE_ENV==='test') return;
    // Background worker consumes jobs from Redis queue:file-processing
    this.workerTimer=setInterval(()=>{
      void this.pollRedisQueue();
    },250);
  }

  onModuleDestroy(){
    if(this.workerTimer){
      clearInterval(this.workerTimer);
      this.workerTimer=null;
    }
  }

  async getQueueStats(){
    if(this.redis.isConnected()){
      const [pendingJobs,rawProcessed]=await Promise.all([
        this.redis.llen(FILE_QUEUE_KEY),
        this.redis.get(JOBS_PROCESSED_KEY),
      ]);
      return {
        backend:'redis',
        pendingJobs,
        processedJobs:rawProcessed?parseInt(rawProcessed,10)||0:this.localProcessedCount,
      };
    }
    return {
      backend:'in-memory',
      pendingJobs:0,
      processedJobs:this.localProcessedCount,
    };
  }

  private async pollRedisQueue(){
    if(this.polling||!this.redis.isConnected()) return;
    this.polling=true;
    try{
      const raw=await this.redis.rpop(FILE_QUEUE_KEY);
      if(!raw) return;
      const job=JSON.parse(raw) as {uploadId?:string};
      if(job?.uploadId){
        await this.completeJob(job.uploadId);
      }
    }catch(e){
      // ignore transient malformed job or disconnect
    }finally{
      this.polling=false;
    }
  }

  private async completeJob(uploadId:string){
    const target=this.store.uploads.get(uploadId);
    if(!target||target.status==='processed') return;
    target.status='processed';
    target.thumbnailUrl=`/uploads/${target.id}/file`;
    this.store.persistUpload(target);
    this.localProcessedCount++;
    if(this.redis.isConnected()){
      await this.redis.incr(JOBS_PROCESSED_KEY);
    }
    this.realtime.publish('evidence.processed',`Evidence ready: ${target.filename}`,{projectId:target.projectId});
  }

  initUpload(projectId:string,dto:InitUploadDto,actor?:AuthUser){
    this.store.assertWritable(actor);
    if(!this.store.projects.some((p)=>p.id===projectId)){
      throw new NotFoundException('Project not found');
    }
    const adminMaxBytes=(this.store.settings.maxUploadMb||15)*1024*1024;
    const maxBytes=dto.kind==='video'?adminMaxBytes:Math.min(MAX_EVIDENCE_BYTES,adminMaxBytes);
    if(dto.totalSize>maxBytes){
      throw new BadRequestException(`File exceeds ${dto.kind} limit of ${maxBytes} bytes`);
    }
    if(!ALLOWED_MIME[dto.kind].includes(dto.mimeType)){
      throw new BadRequestException(`MIME type '${dto.mimeType}' is not allowed for ${dto.kind}`);
    }
    const safeName=sanitizeFilename(dto.filename);
    const ext=path.extname(safeName).toLowerCase();
    if(!ALLOWED_EXT[dto.kind].includes(ext)){
      throw new BadRequestException(`File extension '${ext||'none'}' is not allowed for ${dto.kind}`);
    }

    const id=randomUUID();
    const rec:UploadRecord={
      id,
      projectId,
      filename:safeName,
      mimeType:dto.mimeType,
      kind:dto.kind,
      totalSize:dto.totalSize,
      offset:0,
      status:'uploading',
      storageUrl:`http://${process.env.MINIO_HOST||'localhost'}:${process.env.MINIO_PORT||9000}/${this.minio.bucket}/${projectId}/${id}-${safeName}`,
      createdAt:new Date().toISOString(),
    };
    this.store.uploads.set(id,rec);
    this.chunkBuffers.set(id,[]);
    this.store.persistUpload(rec);
    return rec;
  }

  async uploadChunk(
    projectId:string,
    uploadId:string,
    uploadOffsetHeader:string|undefined,
    chunkBytes:number,
    actor:AuthUser,
    chunkBase64?:string,
  ){
    this.store.assertWritable(actor);
    const rec=this.store.uploads.get(uploadId);
    if(!rec||rec.projectId!==projectId){
      throw new NotFoundException('Upload session not found');
    }
    if(rec.status==='processed'||rec.status==='processing'||rec.status==='uploaded'){
      return rec;
    }
    const expectedOffset=parseInt(String(uploadOffsetHeader??'0'),10);
    if(Number.isNaN(expectedOffset)||expectedOffset!==rec.offset){
      throw new BadRequestException(`Offset mismatch: expected ${rec.offset}`);
    }

    let decodedBytes=chunkBytes;
    if(chunkBase64!==undefined){
      if(!chunkBase64||!BASE64_RE.test(chunkBase64)){
        throw new BadRequestException('Invalid base64 chunk payload');
      }
      const buf=Buffer.from(chunkBase64,'base64');
      if(buf.length===0){
        throw new BadRequestException('Empty chunk payload');
      }
      if(rec.offset+buf.length>rec.totalSize){
        throw new BadRequestException(`Chunk overflow: ${rec.offset+buf.length} exceeds totalSize ${rec.totalSize}`);
      }
      decodedBytes=buf.length;
      const list=this.chunkBuffers.get(uploadId)||[];
      list.push(buf);
      this.chunkBuffers.set(uploadId,list);
    }

    const added=Math.max(0,decodedBytes);
    rec.offset=Math.min(rec.totalSize,rec.offset+added);

    if(rec.offset>=rec.totalSize){
      const chunks=this.chunkBuffers.get(uploadId);
      if(chunks&&chunks.length>0){
        const merged=Buffer.concat(chunks);
        if(!matchesMagicBytes(rec.mimeType,merged)){
          this.chunkBuffers.delete(uploadId);
          this.store.uploads.delete(uploadId);
          this.store.deleteUploadDb(uploadId);
          throw new BadRequestException(`File content signature does not match declared type '${rec.mimeType}'`);
        }
        await this.minio.putObject(objectKeyFor(rec),merged,rec.mimeType);
      }
      this.chunkBuffers.delete(uploadId);
      rec.status='uploaded';

      this.events.emit('evidence.uploaded',{
        projectId:rec.projectId,
        filename:rec.filename,
        actorEmail:actor.email,
      });
      await this.enqueueFileProcessing(rec);
    }
    this.store.persistUpload(rec);
    return rec;
  }

  private async enqueueFileProcessing(rec:UploadRecord){
    rec.status='processing';
    this.store.persistUpload(rec);

    // Prefer real Redis queue; fall back cleanly in tests / offline mode
    if(this.redis.isConnected()){
      const queued=await this.redis.lpush(
        FILE_QUEUE_KEY,
        JSON.stringify({uploadId:rec.id,projectId:rec.projectId,filename:rec.filename,enqueuedAt:new Date().toISOString()}),
      );
      if(queued) return;
    }

    setTimeout(()=>{
      void this.completeJob(rec.id);
    },this.chunkDelayMs);
  }

  getUpload(uploadId:string){
    const rec=this.store.uploads.get(uploadId);
    if(!rec) throw new NotFoundException('Upload not found');
    return rec;
  }

  async getUploadFile(uploadId:string):Promise<{rec:UploadRecord;buffer:Buffer;contentType:string}>{
    const rec=this.getUpload(uploadId);
    const obj=await this.minio.getObject(objectKeyFor(rec));
    if(!obj){
      throw new NotFoundException('File bytes not found in object storage');
    }
    return {rec,buffer:obj.buffer,contentType:rec.mimeType||obj.contentType};
  }

  listProjectEvidence(projectId:string){
    return [...this.store.uploads.values()]
      .filter((u)=>u.projectId===projectId)
      .sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  }
}

@ApiTags('uploads')
@ApiBearerAuth()
@Controller()
export class UploadsController {
  constructor(private readonly svc:UploadsService) {}

  @Throttle({default:{limit:50,ttl:60000}})
  @Post('projects/:id/evidence/upload')
  @Roles('SE')
  @ApiOperation({summary:'Initialize a tus.io-style resumable upload session'})
  init(@Param('id') id:string,@Body() dto:InitUploadDto,@CurrentUser() user:AuthUser){
    return this.svc.initUpload(id,dto,user);
  }

  @Throttle({default:{limit:50,ttl:60000}})
  @Patch('projects/:id/evidence/upload/:uploadId')
  @Roles('SE')
  @ApiOperation({summary:'Upload chunk (optional chunkBase64 binary payload) with Upload-Offset verification'})
  chunk(
    @Param('id') id:string,
    @Param('uploadId') uploadId:string,
    @Headers('upload-offset') offset:string|undefined,
    @Body() body:UploadChunkDto,
    @CurrentUser() user:AuthUser,
  ){
    return this.svc.uploadChunk(id,uploadId,offset,body.chunkSize,user,body.chunkBase64);
  }

  @Get('uploads/:uploadId')
  @Roles('SE')
  @ApiOperation({summary:'Poll upload & background file-processing status'})
  status(@Param('uploadId') uploadId:string){
    return this.svc.getUpload(uploadId);
  }

  @Get('uploads/:uploadId/file')
  @Roles('SE')
  @ApiOperation({summary:'Download actual file bytes from MinIO object storage (authenticated)'})
  async download(@Param('uploadId') uploadId:string,@Res() res:Response){
    const {rec,buffer,contentType}=await this.svc.getUploadFile(uploadId);
    res.setHeader('Content-Type',contentType);
    res.setHeader('Content-Disposition',`attachment; filename="${sanitizeFilename(rec.filename)}"`);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.send(buffer);
  }

  @Get('projects/:id/evidence')
  @Roles('SE')
  @ApiOperation({summary:'List evidence uploads for a project'})
  list(@Param('id') id:string){
    return this.svc.listProjectEvidence(id);
  }
}

@Module({
  controllers:[UploadsController],
  providers:[UploadsService],
  exports:[UploadsService],
})
export class UploadsModule {}
