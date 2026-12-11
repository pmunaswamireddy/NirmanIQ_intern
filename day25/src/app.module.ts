import {Module} from '@nestjs/common';
import {HealthController,HealthService} from './health.service';
import {DemoModule} from './demo.module';

@Module({
  imports:[DemoModule],
  controllers:[HealthController],
  providers:[HealthService],
})
export class AppModule {}
