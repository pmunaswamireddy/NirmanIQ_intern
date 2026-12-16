const assert=require('assert');
const fs=require('fs');
const http=require('http');
const path=require('path');
const {NestFactory}=require('./node_modules/@nestjs/core');
const {AppModule}=require('./apps/api/dist/app.module');
const {setupSwagger}=require('./apps/api/dist/main');
const web=require('./apps/web/dist/index');

function get(port,urlPath){
  return new Promise((resolve,reject)=>{
    http.get(`http://127.0.0.1:${port}${urlPath}`,(res)=>{
      let data='';
      res.on('data',(c)=>(data+=c));
      res.on('end',()=>resolve({status:res.statusCode,body:data}));
    }).on('error',reject);
  });
}

async function run(){
  console.log('--- DAY 28: MONOREPO, SWAGGER & CODE QUALITY TESTS ---');

  // 1. Verify Turborepo, Husky, lint-staged & checklist files
  assert(fs.existsSync(path.join(__dirname,'turbo.json')),'turbo.json missing');
  assert(fs.existsSync(path.join(__dirname,'.husky','pre-commit')),'pre-commit hook missing');
  assert(fs.existsSync(path.join(__dirname,'.husky','pre-push')),'pre-push hook missing');
  assert(fs.existsSync(path.join(__dirname,'CODE_REVIEW_CHECKLIST.md')),'checklist missing');
  console.log('✓ 1. Turborepo, Husky hooks, and Code Review Checklist verified');

  // 2. Verify shared @training/types consumed by apps/web
  const card=web.formatProjectCard({id:'p1',name:'Skyline Heights',location:'Hyderabad',status:'ACTIVE',progress:75});
  assert.strictEqual(card,'Skyline Heights (Hyderabad) [ACTIVE] - 75%');
  console.log('✓ 2. Shared @training/types imported and used cleanly by apps/web');

  // 3. Boot apps/api with Swagger and test /api/docs-json + /projects
  const app=await NestFactory.create(AppModule,{logger:false});
  const doc=setupSwagger(app);
  await app.listen(0);
  const port=app.getHttpServer().address().port;

  try{
    assert(doc.paths['/projects'],'Swagger OpenAPI doc must document /projects');
    assert(doc.components.schemas.CreateProjectDto,'Swagger must expose CreateProjectDto schema');

    const docsRes=await get(port,'/api/docs/');
    assert.strictEqual(docsRes.status,200);
    assert(docsRes.body.includes('Swagger UI'),'Swagger UI HTML must load at /api/docs');

    const projRes=await get(port,'/projects');
    assert.strictEqual(projRes.status,200);
    const parsed=JSON.parse(projRes.body);
    assert.strictEqual(parsed.data[0].name,'Skyline Heights');
    console.log('✓ 3. NestJS Swagger UI (/api/docs) and /projects API verified (3/3)');
  }finally{
    await app.close();
  }
}

run().catch((e)=>{console.error(e);process.exit(1);});
