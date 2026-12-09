import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module';
import {PiiSafeLogger} from './pii-safe-logger';
import {CorrelationIdInterceptor,ResponseEnvelopeInterceptor,TenantContextInterceptor} from './interceptors';

async function bootstrap(){
  const logger=new PiiSafeLogger();
  const app=await NestFactory.create(AppModule,{logger});
  app.useGlobalInterceptors(
    new CorrelationIdInterceptor(logger),
    new TenantContextInterceptor(),
    new ResponseEnvelopeInterceptor(),
  );
  const port=process.env.PORT||3021;
  await app.listen(port);
  logger.log(`Day 21 API listening on http://localhost:${port}`,'Bootstrap');
}

bootstrap();
