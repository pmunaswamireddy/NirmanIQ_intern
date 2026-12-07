import {NestFactory} from '@nestjs/core';
import {ValidationPipe} from '@nestjs/common';
import {AppModule} from './app.module';

async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  app.enableCors({origin:'*',credentials:true});
  app.useGlobalPipes(new ValidationPipe({whitelist:true,transform:true}));

  const port=process.env.PORT||3015;
  await app.listen(port);
  console.log(`[BuildTrack] Day 15 API running at http://localhost:${port}`);
}

bootstrap();
