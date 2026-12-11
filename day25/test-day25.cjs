const assert=require('assert');
const fs=require('fs');
const net=require('net');
const path=require('path');
const {HealthService,probeTcp}=require('./dist/health.service');

async function run(){
  console.log('--- DAY 25: DOCKER, COMPOSE & HEALTH CHECK TESTS ---');

  // 1. Multi-stage production Dockerfile check
  const dockerfile=fs.readFileSync(path.join(__dirname,'Dockerfile'),'utf8');
  assert(dockerfile.includes('AS builder')&&dockerfile.includes('AS runner'),'Must use multi-stage build');
  assert(dockerfile.includes('node:20-alpine'),'Must use lightweight alpine base image');
  assert(dockerfile.includes('npm ci --omit=dev'),'Runtime stage must prune devDependencies');
  console.log('✓ 1. Multi-stage production Dockerfile (<200MB pattern) verified');

  // 2. docker-compose.yml & init.sql check
  const compose=fs.readFileSync(path.join(__dirname,'docker-compose.yml'),'utf8');
  ['api:','postgres:','redis:','minio:','pgadmin:','pg_data:','minio_data:'].forEach((k)=>{
    assert(compose.includes(k),`docker-compose.yml missing ${k}`);
  });
  const initSql=fs.readFileSync(path.join(__dirname,'docker','init.sql'),'utf8');
  assert(initSql.includes('CREATE TABLE IF NOT EXISTS projects'),'init.sql must initialize schema');
  console.log('✓ 2. docker-compose.yml (API + Postgres + Redis + MinIO + pgAdmin) & init.sql verified');

  // 3. Health check TCP probe (open port -> up, closed port -> down)
  const server=net.createServer().listen(0,'127.0.0.1');
  await new Promise((r)=>server.once('listening',r));
  const openPort=server.address().port;
  assert.strictEqual(await probeTcp('127.0.0.1',openPort),'up');
  server.close();
  assert.strictEqual(await probeTcp('127.0.0.1',openPort),'down');
  console.log('✓ 3. TCP service probe verified (up vs down)');

  // 4. HealthService payload check
  const health=new HealthService();
  const report=await health.check();
  assert(['healthy','degraded'].includes(report.status));
  assert('database' in report.services&&'redis' in report.services&&'minio' in report.services);
  assert(typeof report.uptimeSeconds==='number'&&report.version==='1.0.0');
  console.log('✓ 4. GET /health payload verified (4/4)');
}

run().catch((e)=>{console.error(e);process.exit(1);});
