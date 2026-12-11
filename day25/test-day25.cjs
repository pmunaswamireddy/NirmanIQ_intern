const assert=require('assert');
const fs=require('fs');
const net=require('net');
const path=require('path');
const http=require('http');
const {NestFactory}=require('@nestjs/core');
const {AppModule}=require('./dist/app.module');
const {probeTcp}=require('./dist/health.service');

function req(port,urlPath,options={},body=null){
  return new Promise((resolve,reject)=>{
    const r=http.request(`http://127.0.0.1:${port}${urlPath}`,{
      method:options.method||'GET',
      headers:{'Content-Type':'application/json',...(options.headers||{})},
    },(res)=>{
      let data='';
      res.on('data',(c)=>(data+=c));
      res.on('end',()=>resolve({status:res.statusCode,body:data?JSON.parse(data):{}}));
    });
    r.on('error',reject);
    if(body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run(){
  console.log('--- DAY 25: DOCKER, HEALTH & FRIDAY DEMO FULL-API TESTS ---');

  // 1. Multi-stage Dockerfile & Dockerfile.dev check
  const dockerfile=fs.readFileSync(path.join(__dirname,'Dockerfile'),'utf8');
  assert(dockerfile.includes('AS builder')&&dockerfile.includes('AS runner'),'Must use multi-stage build');
  assert(dockerfile.includes('node:20-alpine')&&dockerfile.includes('npm ci --omit=dev'));
  const devDocker=fs.readFileSync(path.join(__dirname,'Dockerfile.dev'),'utf8');
  assert(devDocker.includes('--watch'),'Dev Dockerfile must enable hot reload');
  console.log('✓ 1. Production multi-stage Dockerfile & dev hot-reload Dockerfile.dev verified');

  // 2. docker-compose.yml & init.sql check
  const compose=fs.readFileSync(path.join(__dirname,'docker-compose.yml'),'utf8');
  ['api:','postgres:','redis:','minio:','pgadmin:','pg_data:','minio_data:'].forEach((k)=>{
    assert(compose.includes(k),`docker-compose.yml missing ${k}`);
  });
  const initSql=fs.readFileSync(path.join(__dirname,'docker','init.sql'),'utf8');
  assert(initSql.includes('CREATE TABLE IF NOT EXISTS projects'));
  console.log('✓ 2. docker-compose.yml (API+Postgres+Redis+MinIO+pgAdmin) & init.sql verified');

  // 3. TCP probe check
  const srv=net.createServer().listen(0,'127.0.0.1');
  await new Promise((r)=>srv.once('listening',r));
  const openPort=srv.address().port;
  assert.strictEqual(await probeTcp('127.0.0.1',openPort),'up');
  srv.close();
  assert.strictEqual(await probeTcp('127.0.0.1',openPort),'down');
  console.log('✓ 3. TCP probe (up vs down) verified');

  // 4. Boot NestJS Friday Demo App on ephemeral port and verify complete API
  const app=await NestFactory.create(AppModule,{logger:false});
  await app.listen(0);
  const port=app.getHttpServer().address().port;

  try{
    // Health endpoint
    const health=await req(port,'/health');
    assert.strictEqual(health.status,200);
    assert(['healthy','degraded'].includes(health.body.status));
    assert('database' in health.body.services&&'redis' in health.body.services&&'minio' in health.body.services);
    console.log('✓ 4. GET /health endpoint verified');

    // Auth + RBAC
    const pmLogin=await req(port,'/auth/login',{method:'POST'},{email:'pm@example.com',password:'Password123!'});
    assert.strictEqual(pmLogin.status,201);
    const pmToken=pmLogin.body.accessToken;

    const seLogin=await req(port,'/auth/login',{method:'POST'},{email:'se@example.com',password:'Password123!'});
    const seToken=seLogin.body.accessToken;

    assert.strictEqual((await req(port,'/projects')).status,401,'Unauth must return 401');
    assert.strictEqual((await req(port,'/projects',{method:'POST',headers:{Authorization:`Bearer ${seToken}`}},{name:'Blocked'})).status,403,'SE must get 403');
    console.log('✓ 5. Friday Demo Auth (JWT) & RBAC (401/403) verified');

    // CRUD + Pagination + Search
    const created=await req(port,'/projects',{method:'POST',headers:{Authorization:`Bearer ${pmToken}`}},{name:'Harbor Demo'});
    assert.strictEqual(created.status,201);
    const list=await req(port,'/projects?page=1&limit=2&search=Harbor',{headers:{Authorization:`Bearer ${seToken}`}});
    assert.strictEqual(list.status,200);
    assert.strictEqual(list.body.data[0].name,'Harbor Demo');
    assert.strictEqual(list.body.pagination.total,1);

    await req(port,`/projects/${created.body.id}`,{method:'PUT',headers:{Authorization:`Bearer ${pmToken}`}},{status:'COMPLETED'});
    await req(port,`/projects/${created.body.id}`,{method:'DELETE',headers:{Authorization:`Bearer ${pmToken}`}});
    console.log('✓ 6. Friday Demo CRUD + Pagination + Search verified');

    // tus.io chunked upload + MinIO URL + background job processing
    const startUp=await req(port,'/projects/1/evidence/upload',{method:'POST',headers:{Authorization:`Bearer ${seToken}`}},{
      filename:'demo.jpg',mimeType:'image/jpeg',sizeBytes:11,
    });
    assert.strictEqual(startUp.status,201);
    assert(startUp.body.url.includes('/buildtrack-uploads/1/'));

    await req(port,`/projects/1/evidence/upload/${startUp.body.id}`,{
      method:'PATCH',
      headers:{Authorization:`Bearer ${seToken}`,'upload-offset':'0'},
    },{chunkText:'hello world'});

    await new Promise((r)=>setTimeout(r,60));
    const finalUp=await req(port,`/uploads/${startUp.body.id}`,{headers:{Authorization:`Bearer ${seToken}`}});
    assert.strictEqual(finalUp.body.status,'processed');
    assert(finalUp.body.thumbnailUrl.includes('/thumbs/'));
    console.log('✓ 7. Friday Demo tus.io upload (MinIO URL) + background job -> processed verified (7/7)');
  }finally{
    await app.close();
  }
}

run().catch((e)=>{console.error(e);process.exit(1);});
