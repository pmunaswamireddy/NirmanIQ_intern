const assert=require('assert');
const {lastValueFrom,of}=require('rxjs');
const {Reflector}=require('@nestjs/core');
const {EventEmitter2}=require('@nestjs/event-emitter');

const {maskPii,PiiSafeLogger}=require('./dist/pii-safe-logger');
const {CorrelationIdInterceptor,ResponseEnvelopeInterceptor,TenantContextInterceptor}=require('./dist/interceptors');
const {RolesGuard,ROLE_RANK}=require('./dist/auth-rbac');
const {ProgressService,NotificationListener}=require('./dist/progress.module');
const {envValidationSchema}=require('./dist/config.validation');

async function run(){
  console.log('--- DAY 21: ADVANCED NESTJS PATTERNS TESTS ---');

  // 1. PiiSafeLogger masking
  const masked=maskPii('Login by intern@example.com phone +91 9876541234 name=Alex Dev');
  assert(!masked.includes('intern@example.com'),'Email must be masked');
  assert(masked.includes('i****@example.com'),'Masked email pattern');
  assert(masked.includes('****1234'),'Masked phone pattern');
  assert(masked.includes('A**** D****'),'Masked name pattern');
  console.log('✓ 1. PiiSafeLogger masks emails, phone numbers, and names');

  // 2. Interceptors: CorrelationId, TenantContext, ResponseEnvelope
  const logger=new PiiSafeLogger();
  const headers={};
  const req={method:'GET',url:'/progress/health',headers:{'x-tenant-id':'tenant-west'}};
  const res={setHeader:(k,v)=>{headers[k]=v;}};
  const mockCtx={switchToHttp:()=>({getRequest:()=>req,getResponse:()=>res})};

  await lastValueFrom(new CorrelationIdInterceptor(logger).intercept(mockCtx,{handle:()=>of('ok')}));
  assert(req.correlationId&&headers['X-Correlation-Id']===req.correlationId,'X-Correlation-Id header must be set');

  await lastValueFrom(new TenantContextInterceptor().intercept(mockCtx,{handle:()=>of('ok')}));
  assert.strictEqual(req.tenantId,'tenant-west');

  const envelope=await lastValueFrom(new ResponseEnvelopeInterceptor().intercept(mockCtx,{handle:()=>of({status:'ok'})}));
  assert.deepStrictEqual(envelope.data,{status:'ok'});
  assert.strictEqual(envelope.meta.correlationId,req.correlationId);
  assert(envelope.meta.timestamp);
  console.log('✓ 2. CorrelationId, TenantContext, and ResponseEnvelope interceptors verified');

  // 3. Hierarchical RolesGuard (SA > TA > PD > CXO > PM > PE > SE)
  assert(ROLE_RANK.SA>ROLE_RANK.PM&&ROLE_RANK.PM>ROLE_RANK.PE&&ROLE_RANK.PE>ROLE_RANK.SE);
  const makeGuard=(metaRoles,isPublic,userRole)=>{
    const reflector={
      getAllAndOverride:(key)=>{
        if(key==='isPublic') return isPublic;
        if(key==='roles') return metaRoles;
        return undefined;
      },
    };
    const guard=new RolesGuard(reflector);
    const ctx={getHandler:()=>({}),getClass:()=>({}),switchToHttp:()=>({getRequest:()=>({user:{role:userRole}})})};
    return guard.canActivate(ctx);
  };

  assert.strictEqual(makeGuard(['PM'],true,'SE'),true,'@Public bypasses role check');
  assert.strictEqual(makeGuard(['PM'],false,'SA'),true,'SA satisfies PM requirement');
  assert.strictEqual(makeGuard(['PM'],false,'PD'),true,'PD satisfies PM requirement');
  assert.throws(()=>makeGuard(['PM'],false,'SE'),/Forbidden|requires at least/,'SE must be rejected from PM route');
  console.log('✓ 3. Hierarchical RolesGuard (SA > TA > PD > CXO > PM > PE > SE) verified');

  // 4. EventEmitter NotificationListener
  const emitter=new EventEmitter2();
  const captured=[];
  const spyLogger={log:(m)=>captured.push(m)};
  const listener=new NotificationListener(spyLogger);
  emitter.on('progress.created',(evt)=>listener.handleProgressCreated(evt));
  const svc=new ProgressService(emitter,spyLogger);
  svc.createEntry('Tower A',4,85,'alex@example.com');
  assert(captured.some((m)=>m.includes('PE notified about new progress on Tower A, Floor 4')),'Listener must log PE notification');
  console.log('✓ 4. Event-driven progress.created notification verified');

  // 5. Joi environment validation
  const good=envValidationSchema.validate({NODE_ENV:'test',PORT:3021,DATABASE_URL:'postgres://u:p@localhost:5432/db',JWT_SECRET:'1234567890123456'});
  assert(!good.error,'Valid env must pass Joi');
  const bad=envValidationSchema.validate({NODE_ENV:'invalid',PORT:3021});
  assert(bad.error,'Invalid NODE_ENV or missing DATABASE_URL must fail Joi');
  console.log('✓ 5. Joi configuration schema validation verified (5/5)');
}

run().catch((e)=>{console.error(e);process.exit(1);});
