import {Module} from '@nestjs/common';
import {HealthController,HealthService} from './health.service';

@Module({
  controllers:[HealthController],
  providers:[HealthService],
})
export class AppModule {}
