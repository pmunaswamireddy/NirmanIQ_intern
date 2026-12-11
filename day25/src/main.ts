import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module';

async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  const port=process.env.PORT||3025;
  await app.listen(port);
  console.log(`[BuildTrack] Day 25 API listening on http://localhost:${port}`);
}

bootstrap();
