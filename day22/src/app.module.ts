import {Module} from '@nestjs/common';
import {DashboardCacheService} from './cache.service';
import {DashboardService} from './dashboard.service';
import {ProjectsController} from './projects.controller';

@Module({
  controllers:[ProjectsController],
  providers:[DashboardCacheService,DashboardService],
})
export class AppModule {}
