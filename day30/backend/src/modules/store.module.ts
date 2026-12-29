import {Global,Module} from '@nestjs/common';
import {StoreService} from './store.service';
import {RedisService} from './redis.service';
import {MinioService} from './minio.service';
import {PiiSafeLogger} from '../common/pii-safe-logger';

@Global()
@Module({
  providers:[StoreService,RedisService,MinioService,PiiSafeLogger],
  exports:[StoreService,RedisService,MinioService,PiiSafeLogger],
})
export class CoreModule {}
