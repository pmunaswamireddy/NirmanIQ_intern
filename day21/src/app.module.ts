import {Module} from '@nestjs/common';
import {ConfigModule} from '@nestjs/config';
import {EventEmitterModule} from '@nestjs/event-emitter';
import {envValidationSchema} from './config.validation';
import {PiiSafeLogger} from './pii-safe-logger';
import {CorrelationIdInterceptor,ResponseEnvelopeInterceptor,TenantContextInterceptor} from './interceptors';
import {ProgressModule} from './progress.module';

@Module({
  imports:[
    ConfigModule.forRoot({
      isGlobal:true,
      validationSchema:envValidationSchema,
    }),
    EventEmitterModule.forRoot(),
    ProgressModule,
  ],
  providers:[PiiSafeLogger,CorrelationIdInterceptor,ResponseEnvelopeInterceptor,TenantContextInterceptor],
})
export class AppModule {}
