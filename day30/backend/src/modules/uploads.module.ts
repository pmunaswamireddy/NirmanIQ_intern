import {
  Module,Injectable,Controller,Post,Patch,Get,
  Param,Body,Headers,BadRequestException,NotFoundException,
} from '@nestjs/common';
import {EventEmitter2} from '@nestjs/event-emitter';
import {Throttle} from '@nestjs/throttler';
import {ApiTags,ApiBearerAuth,ApiProperty,ApiOperation} from '@nestjs/swagger';
import {IsString,IsInt,Min,Max,IsIn,MaxLength} from 'class-validator';
import {Type} from 'class-transformer';
import {randomUUID} from 'node:crypto';
import * as path from 'node:path';
import {StoreService,UploadRecord} from './store.service';
import {RealtimeService} from './realtime.module';
import {Roles,CurrentUser,AuthUser} from '../common/security';
import {sanitizeFilename} from '../common/http-infra';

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
}

@Injectable()
export class UploadsService {
  private readonly chunkDelayMs:number;

  constructor(
    private readonly store:StoreService,
    private readonly events:EventEmitter2,
    private readonly realtime:RealtimeService,
  ) {
    this.chunkDelayMs=process.env.NODE_ENV==='test'?5:40;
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
    const bucket=process.env.MINIO_BUCKET||'construction-evidence';
    const rec:UploadRecord={
      id,
      projectId,
      filename:safeName,
      mimeType:dto.mimeType,
      kind:dto.kind,
      totalSize:dto.totalSize,
      offset:0,
      status:'uploading',
      storageUrl:`http://localhost:9000/${bucket}/${projectId}/${id}-${safeName}`,
      createdAt:new Date().toISOString(),
    };
    this.store.uploads.set(id,rec);
    return rec;
  }

  uploadChunk(
    projectId:string,
    uploadId:string,
    uploadOffsetHeader:string|undefined,
    chunkBytes:number,
    actor:AuthUser,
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
    const added=Math.max(0,chunkBytes);
    rec.offset=Math.min(rec.totalSize,rec.offset+added);

    if(rec.offset>=rec.totalSize){
      rec.status='uploaded';
      this.events.emit('evidence.uploaded',{
        projectId:rec.projectId,
        filename:rec.filename,
        actorEmail:actor.email,
      });
      this.enqueueFileProcessing(rec.id);
    }
    return rec;
  }

  private enqueueFileProcessing(uploadId:string){
    const rec=this.store.uploads.get(uploadId);
    if(!rec) return;
    rec.status='processing';
    // Simulates BullMQ 'file-processing' background worker transitioning to processed
    setTimeout(()=>{
      const target=this.store.uploads.get(uploadId);
      if(!target) return;
      target.status='processed';
      target.thumbnailUrl=`${target.storageUrl}.thumb.png`;
      this.realtime.publish('evidence.processed',`Evidence ready: ${target.filename}`,{projectId:target.projectId});
    },this.chunkDelayMs);
  }

  getUpload(uploadId:string){
    const rec=this.store.uploads.get(uploadId);
    if(!rec) throw new NotFoundException('Upload not found');
    return rec;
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
  @ApiOperation({summary:'Upload chunk with Upload-Offset verification'})
  chunk(
    @Param('id') id:string,
    @Param('uploadId') uploadId:string,
    @Headers('upload-offset') offset:string|undefined,
    @Body() body:UploadChunkDto,
    @CurrentUser() user:AuthUser,
  ){
    return this.svc.uploadChunk(id,uploadId,offset,body.chunkSize,user);
  }

  @Get('uploads/:uploadId')
  @Roles('SE')
  @ApiOperation({summary:'Poll upload & background file-processing status'})
  status(@Param('uploadId') uploadId:string){
    return this.svc.getUpload(uploadId);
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
