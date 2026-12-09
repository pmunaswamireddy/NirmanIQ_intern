import {Module} from '@nestjs/common';
import {AppController} from './app.controller';
import {TusUploadService} from './tus-upload.service';
import {FileQueueService} from './file-queue.service';
import {ProjectsQueryService} from './projects-query.service';

@Module({
  controllers:[AppController],
  providers:[TusUploadService,FileQueueService,ProjectsQueryService],
})
export class AppModule {}
