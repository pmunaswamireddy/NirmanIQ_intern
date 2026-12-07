const assert=require('assert');
const http=require('http');

const API_BASE='http://localhost:3015';

function req(path,options={},body=null){
  return new Promise((resolve,reject)=>{
    const url=new URL(path,API_BASE);
    const r=http.request(url,{
      method:options.method||'GET',
      headers:{'Content-Type':'application/json',...(options.headers||{})},
    },(res)=>{
      let data='';
      res.on('data',(c)=>(data+=c));
      res.on('end',()=>{
        try{resolve({status:res.statusCode,body:data?JSON.parse(data):{}});}
        catch(e){resolve({status:res.statusCode,body:data});}
      });
    });
    r.on('error',reject);
    if(body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run(){
  console.log('--- DAY 15 REMODELED TOWER PROGRESS TRACKER TESTS ---');

  // 1. Login PM and SE
  const pm=await req('/auth/login',{method:'POST'},{email:'pm@example.com',password:'Password123!'});
  assert.strictEqual(pm.status,200);
  const pmToken=pm.body.accessToken;

  const se=await req('/auth/login',{method:'POST'},{email:'se@example.com',password:'Password123!'});
  assert.strictEqual(se.status,200);
  const seToken=se.body.accessToken;
  console.log('✓ 1. PM & SE JWT login verified');

  // 2. Unauthenticated request blocked with 401
  const unauth=await req('/projects');
  assert.strictEqual(unauth.status,401);
  console.log('✓ 2. Unauthenticated GET /projects blocked with 401');

  // 3. PM creates project + tower
  const created=await req('/projects',{method:'POST',headers:{Authorization:`Bearer ${pmToken}`}},{name:'Test Tower Site',location:'Pune'});
  assert.strictEqual(created.status,201);
  const projectId=created.body.id;

  const tower=await req(`/projects/${projectId}/towers`,{method:'POST',headers:{Authorization:`Bearer ${pmToken}`}},{name:'Tower X',floorCount:2});
  assert.strictEqual(tower.status,201);
  const floorId=tower.body.floors[0].id;
  console.log('✓ 3. PM created project & tower with floors');

  // 4. SE blocked from creating project (403)
  const seCreate=await req('/projects',{method:'POST',headers:{Authorization:`Bearer ${seToken}`}},{name:'Blocked'});
  assert.strictEqual(seCreate.status,403);
  console.log('✓ 4. SE blocked from POST /projects with 403 Forbidden');

  // 5. SE updates floor progress -> cascades to project progress (100 + 0)/2 = 50%
  const patch=await req(`/floors/${floorId}/progress`,{method:'PATCH',headers:{Authorization:`Bearer ${seToken}`}},{completionPercentage:100});
  assert.strictEqual(patch.status,200);

  const projCheck=await req(`/projects/${projectId}`,{headers:{Authorization:`Bearer ${seToken}`}});
  assert.strictEqual(projCheck.body.progress,50);
  console.log('✓ 5. SE floor update cascaded to 50% project progress');

  // 6. SE blocked from deleting project (403), PM deletes project (200)
  const seDel=await req(`/projects/${projectId}`,{method:'DELETE',headers:{Authorization:`Bearer ${seToken}`}});
  assert.strictEqual(seDel.status,403);

  const pmDel=await req(`/projects/${projectId}`,{method:'DELETE',headers:{Authorization:`Bearer ${pmToken}`}});
  assert.strictEqual(pmDel.status,200);
  console.log('✓ 6. RBAC delete check & cleanup passed (6/6)');
}

run().catch((e)=>{console.error(e);process.exit(1);});
