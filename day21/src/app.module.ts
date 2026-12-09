import {Module,NestModule,MiddlewareConsumer} from '@nestjs/common';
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
export class AppModule implements NestModule {
  configure(consumer:MiddlewareConsumer){
    consumer.apply((req:any,_res:any,next:()=>void)=>{
      req.tenantId=req.headers?.['x-tenant-id']||'tenant-default';
      if(!req.user&&req.headers?.['x-role']){
        req.user={
          role:String(req.headers['x-role']),
          email:String(req.headers['x-user-email']||'intern@example.com'),
          tenantId:req.tenantId,
        };
      }
      next();
    }).forRoutes('*');
  }
}
