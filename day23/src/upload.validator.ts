import {BadRequestException} from '@nestjs/common';
import * as path from 'node:path';

export const VIDEO_MAX_BYTES=15*1024*1024;    // 15 MB
export const EVIDENCE_MAX_BYTES=10*1024*1024; // 10 MB

const VIDEO_TYPES=['video/mp4','video/webm'];
const VIDEO_EXTS=['.mp4','.webm'];

const EVIDENCE_TYPES=['image/jpeg','image/png','application/pdf'];
const EVIDENCE_EXTS=['.jpg','.jpeg','.png','.pdf'];

export function validateUploadMetadata(filename:string,mimeType:string,sizeBytes:number){
  const ext=path.extname(filename||'').toLowerCase();
  const mime=(mimeType||'').toLowerCase();

  if(sizeBytes<=0){
    throw new BadRequestException('File size must be greater than zero');
  }

  const isVideo=VIDEO_TYPES.includes(mime)||VIDEO_EXTS.includes(ext);
  if(isVideo){
    if(!VIDEO_TYPES.includes(mime)||!VIDEO_EXTS.includes(ext)){
      throw new BadRequestException('Video uploads must match .mp4 or .webm MIME and extension');
    }
    if(sizeBytes>VIDEO_MAX_BYTES){
      throw new BadRequestException('Video exceeds 15 MB limit');
    }
    return 'video' as const;
  }

  const isEvidence=EVIDENCE_TYPES.includes(mime)&&EVIDENCE_EXTS.includes(ext);
  if(!isEvidence){
    throw new BadRequestException('Unsupported file type. Allowed: mp4, webm, jpg, png, pdf');
  }
  if(sizeBytes>EVIDENCE_MAX_BYTES){
    throw new BadRequestException('Evidence file exceeds 10 MB limit');
  }
  return 'evidence' as const;
}
