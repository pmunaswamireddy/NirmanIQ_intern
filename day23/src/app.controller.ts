import {Controller,Get,Post,Patch,Param,Query,Body,Headers} from '@nestjs/common';
import {TusUploadService} from './tus-upload.service';
import {ProjectsQueryService} from './projects-query.service';

@Controller()
export class AppController {
  constructor(
    private readonly uploads:TusUploadService,
    private readonly projects:ProjectsQueryService,
  ) {}

  // Exercise 1 & 2: Resumable tus-style upload + background queue trigger
  @Post('projects/:id/evidence/upload')
  startUpload(
    @Param('id') projectId:string,
    @Body() body:{filename:string;mimeType:string;sizeBytes:number},
  ){
    return this.uploads.createUpload(projectId,body.filename,body.mimeType,body.sizeBytes);
  }

  @Patch('projects/:id/evidence/upload/:uploadId')
  async uploadChunk(
    @Param('uploadId') uploadId:string,
    @Headers('upload-offset') offsetHeader:string='0',
    @Body() body:{chunkBase64?:string;chunkText?:string},
  ){
    const buf=body.chunkBase64
      ?Buffer.from(body.chunkBase64,'base64')
      :Buffer.from(body.chunkText||'');
    return this.uploads.patchChunk(uploadId,Number(offsetHeader),buf);
  }

  @Get('uploads/:uploadId')
  getUploadStatus(@Param('uploadId') uploadId:string){
    return this.uploads.getUpload(uploadId);
  }

  // Exercise 3 & 4: Offset pagination + search + filter
  @Get('projects')
  listProjects(
    @Query('page') page?:string,
    @Query('limit') limit?:string,
    @Query('sort') sort?:'createdAt'|'name'|'progress',
    @Query('order') order?:'asc'|'desc',
    @Query('search') search?:string,
    @Query('status') status?:string,
    @Query('startDate') startDate?:string,
  ){
    return this.projects.findOffsetPaginated({
      page:page?Number(page):1,
      limit:limit?Number(limit):10,
      sort,
      order,
      search,
      status,
      startDate,
    });
  }
}
