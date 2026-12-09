import {Injectable,NestInterceptor,ExecutionContext,CallHandler} from '@nestjs/common';
import {randomUUID} from 'node:crypto';
import {Observable} from 'rxjs';
import {map} from 'rxjs/operators';
import {PiiSafeLogger} from './pii-safe-logger';

@Injectable()
export class CorrelationIdInterceptor implements NestInterceptor {
  constructor(private readonly logger:PiiSafeLogger) {}

  intercept(context:ExecutionContext,next:CallHandler):Observable<unknown>{
    const http=context.switchToHttp();
    const req=http.getRequest();
    const res=http.getResponse();
    const cid=req.headers?.['x-correlation-id']||randomUUID();
    req.correlationId=cid;
    res?.setHeader?.('X-Correlation-Id',cid);
    this.logger.log(`${req.method} ${req.url}`,'HTTP',cid);
    return next.handle();
  }
}

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  intercept(context:ExecutionContext,next:CallHandler):Observable<unknown>{
    const req=context.switchToHttp().getRequest();
    req.tenantId=req.headers?.['x-tenant-id']||req.user?.tenantId||'tenant-default';
    if(!req.user&&req.headers?.['x-role']){
      req.user={
        role:String(req.headers['x-role']),
        email:String(req.headers['x-user-email']||'intern@example.com'),
        tenantId:req.tenantId,
      };
    }
    return next.handle();
  }
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context:ExecutionContext,next:CallHandler):Observable<unknown>{
    const req=context.switchToHttp().getRequest();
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
