import 'reflect-metadata';
import {INestApplication,ValidationPipe} from '@nestjs/common';
import {NestFactory} from '@nestjs/core';
import {DocumentBuilder,SwaggerModule} from '@nestjs/swagger';
import helmet from 'helmet';
import {json} from 'express';
import {AppModule} from './app.module';
import {PiiSafeLogger} from './common/pii-safe-logger';
import {
  CorrelationIdInterceptor,
  ResponseEnvelopeInterceptor,
  GlobalExceptionFilter,
} from './common/http-infra';

export function configureApp(app:INestApplication){
  const logger=app.get(PiiSafeLogger);
  app.useLogger(logger);
  // Allow real base64 file upload chunks (up to 5 MB per request)
  app.use(json({limit:'5mb'}));

  app.use(helmet({
    contentSecurityPolicy:{
      directives:{
        defaultSrc:["'self'"],
        scriptSrc:["'self'","'unsafe-inline'"],
        styleSrc:["'self'","'unsafe-inline'"],
        imgSrc:["'self'","data:","https:"],
        objectSrc:["'none'"],
        frameAncestors:["'none'"],
      },
    },
    frameguard:{action:'deny'},
    referrerPolicy:{policy:'no-referrer'},
    crossOriginEmbedderPolicy:false,
  }));

  const allowed=(process.env.ALLOWED_ORIGINS||'http://localhost:3030,http://127.0.0.1:3030')
    .split(',')
    .map((s)=>s.trim())
    .filter(Boolean);

  app.enableCors({
    origin:(origin:string|undefined,cb:(err:Error|null,allow?:boolean)=>void)=>{
      if(!origin||allowed.includes(origin)) return cb(null,true);
      return cb(null,false);
    },
    credentials:true,
    methods:['GET','POST','PATCH','DELETE','OPTIONS'],
    allowedHeaders:['Content-Type','Authorization','X-Correlation-Id','Upload-Offset'],
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist:true,
    forbidNonWhitelisted:true,
    transform:true,
  }));

  app.useGlobalFilters(new GlobalExceptionFilter(logger));
  app.useGlobalInterceptors(
    new CorrelationIdInterceptor(logger),
    new ResponseEnvelopeInterceptor(),
  );

  const swaggerCfg=new DocumentBuilder()
    .setTitle('BuildTrack API (Day 30 Checkpoint #2)')
    .setDescription('Production-hardened Construction Progress Tracker with Super Admin Control Center, SSE live updates, site issues, comments, tus uploads, and PII-safe logging.')
    .setVersion('2.0.0')
    .addBearerAuth()
    .build();
  const doc=SwaggerModule.createDocument(app,swaggerCfg);
  SwaggerModule.setup('api/docs',app,doc);
}

async function bootstrap(){
  const app=await NestFactory.create(AppModule,{bufferLogs:true});
  configureApp(app);
  const port=Number(process.env.PORT||3031);
  await app.listen(port);
  app.get(PiiSafeLogger).log(`Backend running on http://localhost:${port} (Swagger: /api/docs)`,'Bootstrap');
}

if(require.main===module){
  bootstrap().catch((err)=>{
    process.stderr.write(`Fatal startup error: ${err instanceof Error?err.message:String(err)}\n`);
    process.exit(1);
  });
}
