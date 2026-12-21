import {Global,Module} from '@nestjs/common';
import {StoreService} from './store.service';
import {PiiSafeLogger} from '../common/pii-safe-logger';

@Global()
@Module({
  providers:[StoreService,PiiSafeLogger],
  exports:[StoreService,PiiSafeLogger],
})
export class CoreModule {}
