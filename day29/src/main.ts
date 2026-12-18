import {NestFactory} from '@nestjs/core';
import {INestApplication,ValidationPipe} from '@nestjs/common';
import helmet from 'helmet';
import {AppModule} from './app.module';

export function configureSecurityMiddleware(app:INestApplication){
  app.use(
    helmet({
      contentSecurityPolicy:{
        directives:{
          defaultSrc:["'self'"],
          scriptSrc:["'self'"],
          styleSrc:["'self'","'unsafe-inline'"],
          imgSrc:["'self'",'data:'],
          objectSrc:["'none'"],
          frameAncestors:["'none'"],
        },
      },
    }),
  );

  app.enableCors({
    origin:process.env.ALLOWED_ORIGIN||'http://localhost:3027',
    credentials:true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist:true,
      forbidNonWhitelisted:true,
      transform:true,
    }),
  );
}

async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  configureSecurityMiddleware(app);
  const port=process.env.PORT||3029;
  await app.listen(port);
  console.log(`[BuildTrack] Day 29 Security API listening on http://localhost:${port}`);
}

if(require.main===module){
  bootstrap();
}
