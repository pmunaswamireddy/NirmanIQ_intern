const assert=require('assert');
const http=require('http');
const {NestFactory}=require('./backend/node_modules/@nestjs/core');
const {AppModule}=require('./backend/dist/app.module');

function req(port,path,options={},body=null){
  return new Promise((resolve,reject)=>{
    const r=http.request(`http://127.0.0.1:${port}${path}`,{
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
  console.log('--- DAY 26: FULL-STACK INTEGRATION TESTS ---');
  const app=await NestFactory.create(AppModule,{logger:false});
  app.enableCors({origin:['http://localhost:3027'],credentials:true});
  await app.listen(0);
  const port=app.getHttpServer().address().port;

  try{
    // 1. Login -> access + refresh tokens
    const login=await req(port,'/auth/login',{method:'POST'},{email:'pm@example.com',password:'Password123!'});
    assert.strictEqual(login.status,201);
    assert(login.body.accessToken&&login.body.refreshToken);
    console.log('✓ 1. End-to-end login issued access + refresh tokens');

    // 2. Unauthenticated 401 + token refresh flow
    const unauth=await req(port,'/projects');
    assert.strictEqual(unauth.status,401);
    const refreshed=await req(port,'/auth/refresh',{method:'POST'},{refreshToken:login.body.refreshToken});
    assert.strictEqual(refreshed.status,201);
    const token=refreshed.body.accessToken;
    console.log('✓ 2. 401 unauthorized check & /auth/refresh rotation verified');

    // 3. CORS header + authenticated CRUD + dashboard stats
    const list=await req(port,'/projects?page=1&limit=6',{headers:{Origin:'http://localhost:3027',Authorization:`Bearer ${token}`}});
    assert.strictEqual(list.status,200);
    assert.strictEqual(list.headers['access-control-allow-origin'],'http://localhost:3027');

    const created=await req(port,'/projects',{method:'POST',headers:{Authorization:`Bearer ${token}`}},{name:'Oakridge Tower',location:'Pune',towerCount:2});
    assert.strictEqual(created.status,201);

    const stats=await req(port,'/dashboard/stats',{headers:{Authorization:`Bearer ${token}`}});
    assert.strictEqual(stats.body.totalProjects,4);
    console.log('✓ 3. CORS + authenticated Project CRUD + Dashboard stats verified');

    // 4. Simulated 500 error for ApiClient toast handler
    const err500=await req(port,'/simulate-500');
    assert.strictEqual(err500.status,500);
    console.log('✓ 4. Simulated 500 error handling verified (4/4)');
  }finally{
    await app.close();
  }
}

run().catch((e)=>{console.error(e);process.exit(1);});
