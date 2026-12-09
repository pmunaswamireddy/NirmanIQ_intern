import {Injectable} from '@nestjs/common';

export interface FileProcessingJob {
  fileId:string;
  projectId:string;
  kind:'video'|'evidence';
  filename:string;
}

export type JobUpdateCallback=(fileId:string,status:'processing'|'processed',thumbnailUrl:string)=>void;

// BullMQ-compatible background queue ('file-processing')
@Injectable()
export class FileQueueService {
  private jobs:Array<FileProcessingJob&{status:'queued'|'processing'|'completed'}>=[];

  async addFileProcessingJob(job:FileProcessingJob,onUpdate:JobUpdateCallback){
    const entry:FileProcessingJob&{status:'queued'|'processing'|'completed'}={...job,status:'queued'};
    this.jobs.push(entry);

    // Process asynchronously so HTTP upload response stays fast
    setTimeout(async()=>{
      entry.status='processing';
      const thumb=`http://localhost:9000/buildtrack-uploads/thumbs/${job.fileId}.jpg`;
      onUpdate(job.fileId,'processing',thumb);
      await new Promise((r)=>setTimeout(r,20));
      entry.status='completed';
      onUpdate(job.fileId,'processed',thumb);
    },15);

    return {queue:'file-processing',jobId:`job-${this.jobs.length}`};
  }

  getJobs(){
    return this.jobs;
  }
}
