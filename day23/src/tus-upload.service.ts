import {Injectable,NotFoundException,ConflictException} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {validateUploadMetadata} from './upload.validator';
import {FileQueueService} from './file-queue.service';

export interface UploadRecord {
  id:string;
  projectId:string;
  filename:string;
  mimeType:string;
  kind:'video'|'evidence';
  totalSize:number;
  receivedBytes:number;
  chunks:Buffer[];
  status:'uploading'|'uploaded'|'processing'|'processed';
  downloadUrl:string;
  thumbnailUrl?:string;
}

const MINIO_BASE=process.env.MINIO_ENDPOINT||'http://localhost:9000/buildtrack-uploads';

@Injectable()
export class TusUploadService {
  private uploads=new Map<string,UploadRecord>();

  constructor(private readonly fileQueue:FileQueueService) {}

  createUpload(projectId:string,filename:string,mimeType:string,totalSize:number){
    const kind=validateUploadMetadata(filename,mimeType,totalSize);
    const id=randomUUID();
    const record:UploadRecord={
      id,
      projectId,
      filename,
      mimeType,
      kind,
      totalSize,
      receivedBytes:0,
      chunks:[],
      status:'uploading',
      downloadUrl:`${MINIO_BASE}/${projectId}/${id}-${filename}`,
    };
    this.uploads.set(id,record);
    return {uploadId:id,offset:0,totalSize,downloadUrl:record.downloadUrl};
  }

  async patchChunk(uploadId:string,offset:number,chunk:Buffer){
    const record=this.uploads.get(uploadId);
    if(!record) throw new NotFoundException('Upload session not found');
    if(offset!==record.receivedBytes){
      throw new ConflictException(`Offset mismatch: expected ${record.receivedBytes}, got ${offset}`);
    }

    record.chunks.push(chunk);
    record.receivedBytes+=chunk.length;

    if(record.receivedBytes>=record.totalSize){
      record.status='uploaded';
      await this.fileQueue.addFileProcessingJob(
        {fileId:record.id,projectId:record.projectId,kind:record.kind,filename:record.filename},
        (fileId,status,thumbnailUrl)=>{
          const target=this.uploads.get(fileId);
          if(target){
            target.status=status;
            target.thumbnailUrl=thumbnailUrl;
          }
        },
      );
    }

    return {
      uploadId:record.id,
      offset:record.receivedBytes,
      totalSize:record.totalSize,
      status:record.status,
      downloadUrl:record.downloadUrl,
    };
  }

  getUpload(uploadId:string){
    const record=this.uploads.get(uploadId);
    if(!record) throw new NotFoundException('Upload session not found');
    const {chunks:_chunks,...meta}=record;
    return meta;
  }
}
