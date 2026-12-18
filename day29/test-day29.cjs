const assert=require('assert');
const http=require('http');
const {NestFactory}=require('@nestjs/core');
const {AppModule}=require('./dist/app.module');
const {configureSecurityMiddleware}=require('./dist/main');
const {escapeHtml,buildSafeProjectLookup}=require('./dist/security.controller');

function req(port,urlPath,options={},body=null){
  return new Promise((resolve,reject)=>{
    const r=http.request(`http://127.0.0.1:${port}${urlPath}`,{
      method:options.method||'GET',
      headers:{'Content-Type':'application/json',...(options.headers||{})},
    },(res)=>{
      let data='';
      res.on('data',(c)=>(data+=c));
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:data?JSON.parse(data):{}}));
    });
    r.on('error',reject);
    if(body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run(){
  console.log('--- DAY 29: SECURITY FUNDAMENTALS TESTS ---');

  // 1. Verify XSS escaping & parameterized SQL helper
  const xssOut=escapeHtml('<script>alert("xss")</script>');
  assert(!xssOut.includes('<script>'),'HTML tags must be escaped');
  assert.strictEqual(xssOut,'&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');

  const safeSql=buildSafeProjectLookup("'; DROP TABLE projects;--");
  assert.strictEqual(safeSql.sql,'SELECT id, name, status FROM projects WHERE name = $1');
  assert.strictEqual(safeSql.params[0],"'; DROP TABLE projects;--");
  console.log('✓ 1. XSS HTML escaping and SQLi parameterized binding verified');

  // Boot NestJS app with Helmet + CSP + ValidationPipe + ThrottlerGuard
  const app=await NestFactory.create(AppModule,{logger:false});
  configureSecurityMiddleware(app);
  await app.listen(0);
  const port=app.getHttpServer().address().port;

  try{
    // 2. Verify Helmet & CSP security headers
    const res=await req(port,'/projects');
    assert.strictEqual(res.status,200);
    assert(res.headers['content-security-policy'].includes("default-src 'self'"),'CSP header must be set');
    assert(res.headers['content-security-policy'].includes("frame-ancestors 'none'"),'Clickjacking frame-ancestors none must be set');
    assert.strictEqual(res.headers['x-content-type-options'],'nosniff');
    console.log('✓ 2. Helmet + Content-Security-Policy headers verified');

    // 3. Verify forbidNonWhitelisted rejects extra fields (Mass Assignment protection)
    const bad=await req(port,'/projects',{method:'POST'},{name:'Skyline',isAdmin:true});
    assert.strictEqual(bad.status,400,'Unexpected field isAdmin must be rejected with 400');

    const good=await req(port,'/projects',{method:'POST'},{name:'<b>Safe Tower</b>'});
    assert.strictEqual(good.status,201);
    assert.strictEqual(good.body.name,'&lt;b&gt;Safe Tower&lt;/b&gt;');
    console.log('✓ 3. Mass assignment protection (forbidNonWhitelisted) & XSS input escaping verified');

    // 4. Verify ThrottlerGuard 5/min limit on POST /auth/login (6th call returns 429)
    for(let i=1;i<=5;i++){
      const ok=await req(port,'/auth/login',{method:'POST'},{email:'pm@example.com',password:'Password123!'});
      assert.strictEqual(ok.status,201,`Auth attempt ${i} of 5 should succeed`);
    }
    const blocked=await req(port,'/auth/login',{method:'POST'},{email:'pm@example.com',password:'Password123!'});
    assert.strictEqual(blocked.status,429,'6th auth request within 1 min must return 429 Too Many Requests');

    // Upload endpoint uses separate 50/min throttle bucket
    const upload=await req(port,'/uploads',{method:'POST'},{filename:'photo.jpg'});
    assert.strictEqual(upload.status,201);
    console.log('✓ 4. ThrottlerGuard rate limiting (auth 5/min -> 429 on 6th call, uploads 50/min) verified (4/4)');
  }finally{
    await app.close();
  }
}

run().catch((e)=>{console.error(e);process.exit(1);});
