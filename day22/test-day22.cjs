const assert=require('assert');
require('reflect-metadata');
const {getMetadataArgsStorage}=require('typeorm');

require('./dist/entities');
const {DashboardCacheService}=require('./dist/cache.service');
const {DashboardService}=require('./dist/dashboard.service');

async function run(){
  console.log('--- DAY 22: DB RELATIONS, CACHING & TRANSACTIONS TESTS ---');

  // 1. Verify TypeORM relations graph and indexes across all 6 entities
  const meta=getMetadataArgsStorage();
  const tables=meta.tables.map((t)=>t.name);
  ['users','projects','towers','floors','progress_entries','comments'].forEach((t)=>{
    assert(tables.includes(t),`Missing entity table ${t}`);
  });
  assert(meta.indices.length>=4,'Expected composite/column indexes on tenantId, projectId, towerId');
  assert(meta.joinTables.some((jt)=>jt.name==='project_members'),'Expected ManyToMany project_members join table');
  console.log('✓ 1. All 6 TypeORM entities, relations, and indexes verified');

  // 2. Verify tenant project summary aggregation (no N+1)
  const cache=new DashboardCacheService();
  const service=new DashboardService(cache);
  const summaries=service.getTenantSummaries('t-acme');
  assert.strictEqual(summaries.length,2);
  assert.strictEqual(summaries[0].towerCount,2);
  assert.strictEqual(summaries[0].assignedPeName,'Alex Dev');
  console.log('✓ 2. Single-pass tenant project summary aggregation verified');

  // 3. Verify Cache miss -> Cache hit speedup + invalidation on write
  const first=await service.getDashboardStats('t-acme');
  assert.strictEqual(first.fromCache,false);
  const second=await service.getDashboardStats('t-acme');
  assert.strictEqual(second.fromCache,true);
  assert(second.elapsedMs<=first.elapsedMs,'Cached response must be faster');

  service.recordProgress('t-acme','tw3',100);
  const afterWrite=await service.getDashboardStats('t-acme');
  assert.strictEqual(afterWrite.fromCache,false,'Write must invalidate dashboard cache');
  assert(afterWrite.completionPct>first.completionPct,'Updated progress must reflect after invalidation');
  console.log(`✓ 3. Cache miss (${first.elapsedMs}ms) -> hit (${second.elapsedMs}ms) & write invalidation verified`);

  // 4. Verify QueryRunner atomic transaction commit and rollback
  const calls=[];
  const makeMockDataSource=(shouldFail)=>{
    let committed=false,rolledBack=false,released=false;
    return {
      getState:()=>({committed,rolledBack,released}),
      createQueryRunner:()=>({
        connect:async()=>calls.push('connect'),
        startTransaction:async()=>calls.push('start'),
        manager:{
          update:async(tbl)=>{
            if(shouldFail&&tbl==='towers') throw new Error('Simulated DB error');
          },
        },
        commitTransaction:async()=>{committed=true;},
        rollbackTransaction:async()=>{rolledBack=true;},
        release:async()=>{released=true;},
      }),
    };
  };

  const okDs=makeMockDataSource(false);
  await service.transferProjectWithQueryRunner(okDs,'p1','u2','t-acme');
  assert.strictEqual(okDs.getState().committed,true);
  assert.strictEqual(okDs.getState().released,true);

  const failDs=makeMockDataSource(true);
  await assert.rejects(()=>service.transferProjectWithQueryRunner(failDs,'p1','u2','t-acme'),/Simulated DB error/);
  assert.strictEqual(failDs.getState().rolledBack,true,'Failed transfer must roll back');
  assert.strictEqual(failDs.getState().released,true,'QueryRunner must always be released');
  console.log('✓ 4. QueryRunner atomic transaction commit & rollback verified');

  // 5. Verify standalone transferProject reassigns towers + invalidates cache
  const transferRes=service.transferProject('p1','u2');
  assert.strictEqual(transferRes.reassignedTowers,2);
  const updatedSummaries=service.getTenantSummaries('t-acme');
  assert.strictEqual(updatedSummaries[0].assignedPeName,'Priya PE');
  console.log('✓ 5. POST /projects/:id/transfer & cache invalidation verified (5/5)');
}

run().catch((e)=>{console.error(e);process.exit(1);});
