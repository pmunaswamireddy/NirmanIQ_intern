import {
  Injectable,NestInterceptor,ExecutionContext,CallHandler,
  Catch,ExceptionFilter,ArgumentsHost,HttpException,HttpStatus,
} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import * as path from 'node:path';
import * as Joi from 'joi';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {PiiSafeLogger} from './pii-safe-logger';

export const envValidationSchema=Joi.object({
  NODE_ENV:Joi.string().valid('development','production','test').default('development'),
  PORT:Joi.number().port().default(3031),
  JWT_SECRET:Joi.string().min(16).when('NODE_ENV',{
    is:'production',
    then:Joi.required(),
    otherwise:Joi.optional(),
  }),
  ALLOWED_ORIGINS:Joi.string().default('http://localhost:3030,http://127.0.0.1:3030'),
  DB_HOST:Joi.string().default('localhost'),
  DB_PORT:Joi.number().port().default(5432),
  REDIS_HOST:Joi.string().default('localhost'),
  REDIS_PORT:Joi.number().port().default(6379),
  MINIO_HOST:Joi.string().default('localhost'),
  MINIO_PORT:Joi.number().port().default(9000),
});

export function escapeHtml(raw:string):string{
  return String(raw||'')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#39;');
}

// Defend against CSV formula injection in Excel / Google Sheets (even with leading spaces)
export function escapeCsvCell(raw:unknown):string{
  let str=String(raw??'').replace(/\r?\n/g,' ');
  if(/^\s*[=+\-@\t\r]/.test(str)){
    str=`'${str}`;
  }
  if(str.includes(',')||str.includes('"')){
    str=`"${str.replace(/"/g,'""')}"`;
  }
  return str;
}

// Strip path traversal (../), null bytes, and special shell characters
export function sanitizeFilename(raw:string):string{
  const base=path.basename(String(raw||'').replace(/\\/g,'/').replace(/\0/g,''));
  const clean=base.replace(/[^a-zA-Z0-9._-]/g,'_').replace(/\.{2,}/g,'.');
  return clean.length>0?clean.slice(0,120):'upload.bin';
}

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  constructor(private readonly logger:PiiSafeLogger) {}

  intercept(ctx:ExecutionContext,next:CallHandler):Observable<unknown>{
    const req=ctx.switchToHttp().getRequest();
    const res=ctx.switchToHttp().getResponse();
    const incoming=String(req.headers?.['x-correlation-id']||'').trim();
    const cid=incoming&&/^[a-zA-Z0-9-]{8,64}$/.test(incoming)?incoming:randomUUID();
    req.correlationId=cid;
    res?.setHeader?.('X-Correlation-Id',cid);
    this.logger.log(`${req.method} ${req.url}`,'HTTP',cid);
    return next.handle();
  }
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(ctx:ExecutionContext,next:CallHandler):Observable<unknown>{
    const req=ctx.switchToHttp().getRequest();
    const url=String(req?.url||'');
    const accept=String(req?.headers?.accept||'');
    // Never wrap SSE frames in { data, meta } envelope
    if(url.startsWith('/events/stream')||accept.includes('text/event-stream')){
      return next.handle();
    }
    return next.handle().pipe(
      map((data)=>({
        data,
        meta:{
          timestamp:new Date().toISOString(),
          correlationId:req.correlationId||'none',
        },
      })),
    );
  }
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger:PiiSafeLogger) {}

  catch(exception:unknown,host:ArgumentsHost){
    const ctx=host.switchToHttp();
    const req=ctx.getRequest();
    const res=ctx.getResponse();

    let status=HttpStatus.INTERNAL_SERVER_ERROR;
    let message:string|string[]='Internal server error';
    let error='InternalServerError';

    if(exception instanceof HttpException){
      status=exception.getStatus();
      const body=exception.getResponse();
      if(typeof body==='string'){
        message=body;
        error=exception.name;
      }else if(typeof body==='object'&&body!==null){
        const obj=body as Record<string,unknown>;
        message=(obj.message as string|string[])||exception.message;
        error=(obj.error as string)||exception.name;
      }
      if(status===HttpStatus.BAD_REQUEST&&typeof message==='string'&&/in JSON at position|Unexpected token.*JSON/i.test(message)){
        message='Malformed JSON request body';
      }
    }else if(exception&&typeof exception==='object'&&'type' in exception&&(exception as {type?:string}).type==='entity.parse.failed'){
      status=HttpStatus.BAD_REQUEST;
      message='Malformed JSON request body';
      error='BadRequestException';
    }

    // Never leak internal stack traces to client
    this.logger.error(
      `${req?.method} ${req?.url} -> ${status}: ${Array.isArray(message)?message.join('; '):message}`,
      exception instanceof Error&&status>=500?exception.stack:undefined,
      'ExceptionFilter',
      req?.correlationId,
    );

    res.status(status).json({
      statusCode:status,
      error,
      message,
      timestamp:new Date().toISOString(),
      path:req?.url||'',
      correlationId:req?.correlationId||'none',
    });
  }
}
