import {NestFactory} from '@nestjs/core';
import {ValidationPipe} from '@nestjs/common';
import {DocumentBuilder,SwaggerModule} from '@nestjs/swagger';
import {AppModule} from './app.module';

export function setupSwagger(app:any){
  const config=new DocumentBuilder()
    .setTitle('BuildTrack Monorepo API')
    .setDescription('Day 28 Swagger / OpenAPI Documentation sharing @training/types')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const doc=SwaggerModule.createDocument(app,config);
  SwaggerModule.setup('api/docs',app,doc);
  return doc;
}

async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({whitelist:true,transform:true}));
  setupSwagger(app);

  const port=process.env.PORT||3029;
  await app.listen(port);
  console.log(`[BuildTrack] Day 28 API listening on http://localhost:${port}`);
  console.log(`[BuildTrack] Swagger UI available at http://localhost:${port}/api/docs`);
}

if(require.main===module){
  bootstrap();
}
