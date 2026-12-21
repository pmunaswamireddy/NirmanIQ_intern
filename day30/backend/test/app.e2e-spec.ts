import {Test} from '@nestjs/testing';
import {INestApplication} from '@nestjs/common';
import * as request from 'supertest';
import {AppModule} from '../src/app.module';
import {configureApp} from '../src/main';

describe('Day 30 API E2E (Security & RBAC Break Tests)',()=>{
  let app:INestApplication;
  let pmToken='';
  let seToken='';
  let pmRefresh='';

  beforeAll(async ()=>{
    process.env.NODE_ENV='test';
    const mod=await Test.createTestingModule({imports:[AppModule]}).compile();
    app=mod.createNestApplication();
    configureApp(app);
    await app.init();

    const pmRes=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'pm@example.com',password:'Password123!'})
      .expect(201);
    pmToken=pmRes.body.data.accessToken;
    pmRefresh=pmRes.body.data.refreshToken;

    const seRes=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'se@example.com',password:'Password123!'})
      .expect(201);
    seToken=seRes.body.data.accessToken;
  });

  afterAll(async ()=>{
    await app.close();
  });

  it('returns Helmet CSP headers and public /health + Swagger JSON',async ()=>{
    const res=await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-correlation-id']).toBeTruthy();
    expect(res.body.data.status).toBe('ok');

    const docs=await request(app.getHttpServer()).get('/api/docs-json').expect(200);
    expect(docs.body.info.title).toContain('BuildTrack API');
  });

  it('blocks missing, tampered, and refresh-as-access tokens with 401',async ()=>{
    await request(app.getHttpServer()).get('/projects').expect(401);
    await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization','Bearer forged.jwt.token')
      .expect(401);
    await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization',`Bearer ${pmRefresh}`)
      .expect(401);
  });

  it('returns authoritative user role from /auth/me',async ()=>{
    const me=await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization',`Bearer ${seToken}`)
      .expect(200);
    expect(me.body.data.role).toBe('SE');
  });

  it('blocks SE from PM-only create/delete endpoints with 403',async ()=>{
    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${seToken}`)
      .send({name:'Unauthorized Site',location:'Goa'})
      .expect(403);

    await request(app.getHttpServer())
      .delete('/projects/11111111-1111-4111-8111-111111111101')
      .set('Authorization',`Bearer ${seToken}`)
      .expect(403);
  });

  it('rejects mass assignment, malformed JSON, and escapes XSS payloads',async ()=>{
    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'Hack',location:'Goa',isAdmin:true})
      .expect(400);

    const badJson=await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .set('Content-Type','application/json')
      .send('{"bad json')
      .expect(400);
    expect(badJson.body.message).toBe('Malformed JSON request body');

    const xss=await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'<img src=x onerror=alert(1)>',location:'Pune'})
      .expect(201);
    expect(xss.body.data.name).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(xss.body.data.name).not.toContain('<img');
  });

  it('handles SQLi search safely and returns 404 for unknown project ID',async ()=>{
    const sqli=await request(app.getHttpServer())
      .get('/projects?search=%27%20OR%201%3D1--')
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(200);
    expect(sqli.body.data.items).toEqual([]);

    await request(app.getHttpServer())
      .get('/projects/non-existent-id')
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(404);
  });

  it('runs resumable tus upload flow end-to-end as SE',async ()=>{
    const pid='11111111-1111-4111-8111-111111111101';
    const init=await request(app.getHttpServer())
      .post(`/projects/${pid}/evidence/upload`)
      .set('Authorization',`Bearer ${seToken}`)
      .send({filename:'../slab.jpg',mimeType:'image/jpeg',kind:'evidence',totalSize:500})
      .expect(201);
    const id=init.body.data.id;
    expect(init.body.data.filename).toBe('slab.jpg');

    await request(app.getHttpServer())
      .patch(`/projects/${pid}/evidence/upload/${id}`)
      .set('Authorization',`Bearer ${seToken}`)
      .set('Upload-Offset','0')
      .send({chunkSize:500})
      .expect(200);

    await new Promise((r)=>setTimeout(r,30));
    const status=await request(app.getHttpServer())
      .get(`/uploads/${id}`)
      .set('Authorization',`Bearer ${seToken}`)
      .expect(200);
    expect(status.body.data.status).toBe('processed');
  });

  it('enforces auth rate limit (429) on brute-force login attempts',async ()=>{
    let got429=false;
    for (let i=0;i<8;i++){
      const res=await request(app.getHttpServer())
        .post('/auth/login')
        .send({email:'pm@example.com',password:'wrong'});
      if(res.status===429){
        got429=true;
        break;
      }
    }
    expect(got429).toBe(true);
  });
});
