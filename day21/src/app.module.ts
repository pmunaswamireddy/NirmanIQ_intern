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
      ignoreEnvFile:true,
      load:[()=>({
        NODE_ENV:process.env.NODE_ENV||'development',
        PORT:process.env.PORT||3021,
        DATABASE_URL:process.env.DATABASE_URL||'postgres://user:secretpassword@localhost:5432/buildtrack_training',
        JWT_SECRET:process.env.JWT_SECRET||'dev-secret-key-min-16-chars',
      })],
      validationSchema:envValidationSchema,
    }),
    EventEmitterModule.forRoot(),
    ProgressModule,
  ],
  providers:[PiiSafeLogger,CorrelationIdInterceptor,ResponseEnvelopeInterceptor,TenantContextInterceptor],
})
export class AppModule {}
