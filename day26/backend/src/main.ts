import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module';

async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  app.enableCors({
    origin:['http://localhost:3027','http://127.0.0.1:3027'],
    credentials:true,
  });
  const port=process.env.PORT||3026;
  await app.listen(port);
  console.log(`[BuildTrack] Day 26 API listening on http://localhost:${port}`);
}

bootstrap();
