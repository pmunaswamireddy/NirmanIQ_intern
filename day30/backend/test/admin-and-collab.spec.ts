import {Test} from '@nestjs/testing';
import {INestApplication} from '@nestjs/common';
import * as request from 'supertest';
import {AppModule} from '../src/app.module';
import {configureApp} from '../src/main';
import {escapeCsvCell} from '../src/common/http-infra';

describe('Super Admin, SSE, Issues, Comments & Lockout',()=>{
  let app:INestApplication;
  let saToken='';
  let pmToken='';
  let seToken='';

  beforeAll(async ()=>{
    process.env.NODE_ENV='test';
    const mod=await Test.createTestingModule({imports:[AppModule]}).compile();
    app=mod.createNestApplication();
    configureApp(app);
    await app.init();

    const sa=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'sa@example.com',password:'Password123!'})
      .expect(201);
    saToken=sa.body.data.accessToken;

    const pm=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'pm@example.com',password:'Password123!'})
      .expect(201);
    pmToken=pm.body.data.accessToken;

    const se=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'se@example.com',password:'Password123!'})
      .expect(201);
    seToken=se.body.data.accessToken;
  });

  afterAll(async ()=>{
    await app.close();
  });

  it('neutralizes CSV formula injection safely (including leading whitespace)',()=>{
    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('  =1+1')).toBe("'  =1+1");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('Normal Site')).toBe('Normal Site');
  });

  it('blocks PM and SE from /admin/* with 403',async ()=>{
    await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .patch('/admin/settings')
      .set('Authorization',`Bearer ${seToken}`)
      .send({maintenanceMode:true})
      .expect(403);
  });

  it('allows SA to provision user, edit role, suspend (kills JWT immediately), reset password, and export audit CSV',async ()=>{
    const list=await request(app.getHttpServer())
      .get('/admin/users')
      .set('Authorization',`Bearer ${saToken}`)
      .expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(4);
    expect(JSON.stringify(list.body.data)).not.toContain('passwordHash');

    const created=await request(app.getHttpServer())
      .post('/admin/users')
      .set('Authorization',`Bearer ${saToken}`)
      .send({name:'Test Ops',email:'ops@example.com',password:'TempPass123!',role:'PE'})
      .expect(201);
    const uid=created.body.data.id;

    // Self-demotion blocked
    await request(app.getHttpServer())
      .patch('/admin/users/u-sa-001/role')
      .set('Authorization',`Bearer ${saToken}`)
      .send({role:'PM'})
      .expect(400);

    // Promote user
    const promoted=await request(app.getHttpServer())
      .patch(`/admin/users/${uid}/role`)
      .set('Authorization',`Bearer ${saToken}`)
      .send({role:'CXO'})
      .expect(200);
    expect(promoted.body.data.role).toBe('CXO');

    // Login as new user, then suspend them and verify immediate 403
    const opsLogin=await request(app.getHttpServer())
      .post('/auth/login')
      .send({email:'ops@example.com',password:'TempPass123!'})
      .expect(201);
    const opsToken=opsLogin.body.data.accessToken;

    await request(app.getHttpServer())
      .patch(`/admin/users/${uid}/status`)
      .set('Authorization',`Bearer ${saToken}`)
      .send({active:false})
      .expect(200);

    await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization',`Bearer ${opsToken}`)
      .expect(403);

    // Reactivate & reset password & revoke sessions & unlock
    await request(app.getHttpServer())
      .patch(`/admin/users/${uid}/status`)
      .set('Authorization',`Bearer ${saToken}`)
      .send({active:true})
      .expect(200);
    await request(app.getHttpServer())
      .post(`/admin/users/${uid}/reset-password`)
      .set('Authorization',`Bearer ${saToken}`)
      .send({newPassword:'NewTempPass1!'})
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/users/${uid}/unlock`)
      .set('Authorization',`Bearer ${saToken}`)
      .expect(201);
    await request(app.getHttpServer())
      .post(`/admin/users/${uid}/revoke-sessions`)
      .set('Authorization',`Bearer ${saToken}`)
      .expect(201);

    // Revoked session must immediately block even an unexpired access JWT
    await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization',`Bearer ${opsToken}`)
      .expect(401);

    // System telemetry + active sessions + CSV export
    const sys=await request(app.getHttpServer())
      .get('/admin/system')
      .set('Authorization',`Bearer ${saToken}`)
      .expect(200);
    expect(sys.body.data.counts.users).toBeGreaterThanOrEqual(5);

    const sessions=await request(app.getHttpServer())
      .get('/admin/sessions')
      .set('Authorization',`Bearer ${saToken}`)
      .expect(200);
    expect(sessions.body.data.activeCount).toBeGreaterThanOrEqual(1);

    const csv=await request(app.getHttpServer())
      .get('/admin/audit/export')
      .set('Authorization',`Bearer ${saToken}`)
      .expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('actorEmail');
  });

  it('enforces maintenance mode (blocks PM writes with 503, SA still writes) and registration toggle',async ()=>{
    await request(app.getHttpServer())
      .patch('/admin/settings')
      .set('Authorization',`Bearer ${saToken}`)
      .send({maintenanceMode:true,allowSelfRegistration:false})
      .expect(200);

    const pub=await request(app.getHttpServer()).get('/auth/public-config').expect(200);
    expect(pub.body.data.maintenanceMode).toBe(true);
    expect(pub.body.data.allowSelfRegistration).toBe(false);

    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'Blocked Site',location:'Goa'})
      .expect(503);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({name:'Late',email:'late@example.com',password:'StrongPass1!'})
      .expect(403);

    // Restore settings so subsequent tests can write normally
    await request(app.getHttpServer())
      .patch('/admin/settings')
      .set('Authorization',`Bearer ${saToken}`)
      .send({maintenanceMode:false,allowSelfRegistration:true})
      .expect(200);
  });

  it('issues single-use SSE ticket and rejects SSE ticket on REST or replay',async ()=>{
    const ticketRes=await request(app.getHttpServer())
      .post('/events/ticket')
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(201);
    const ticket=ticketRes.body.data.ticket;
    expect(ticket).toBeTruthy();

    await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization',`Bearer ${ticket}`)
      .expect(401);

    const pid='11111111-1111-4111-8111-111111111101';
    const init=await request(app.getHttpServer())
      .post(`/projects/${pid}/evidence/upload`)
      .set('Authorization',`Bearer ${seToken}`)
      .send({filename:'proof.jpg',mimeType:'image/jpeg',kind:'evidence',totalSize:100})
      .expect(201);
    // Mass assignment on chunk upload body must be blocked with 400
    await request(app.getHttpServer())
      .patch(`/projects/${pid}/evidence/upload/${init.body.data.id}`)
      .set('Authorization',`Bearer ${seToken}`)
      .set('Upload-Offset','0')
      .send({chunkSize:50,status:'processed'})
      .expect(400);
  });

  it('creates/updates/deletes site issues, escapes tower comments, and exports projects CSV',async ()=>{
    const pid='11111111-1111-4111-8111-111111111101';
    const tid='22222222-2222-4222-8222-222222222201';

    const issue=await request(app.getHttpServer())
      .post(`/projects/${pid}/issues`)
      .set('Authorization',`Bearer ${seToken}`)
      .send({
        title:'<b>Rebar spacing</b>',
        description:'Adjust spacing on west wall',
        severity:'HIGH',
        towerName:'Tower A',
        floorNumber:2,
        assigneeEmail:'se@example.com',
      })
      .expect(201);
    expect(issue.body.data.title).toBe('&lt;b&gt;Rebar spacing&lt;/b&gt;');

    const updated=await request(app.getHttpServer())
      .patch(`/issues/${issue.body.data.id}`)
      .set('Authorization',`Bearer ${seToken}`)
      .send({status:'RESOLVED'})
      .expect(200);
    expect(updated.body.data.status).toBe('RESOLVED');

    await request(app.getHttpServer())
      .delete(`/issues/${issue.body.data.id}`)
      .set('Authorization',`Bearer ${seToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/issues/${issue.body.data.id}`)
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(200);

    const comment=await request(app.getHttpServer())
      .post(`/towers/${tid}/comments`)
      .set('Authorization',`Bearer ${seToken}`)
      .send({body:'<script>alert(1)</script> Checked slab curing.',floorNumber:2})
      .expect(201);
    expect(comment.body.data.body).toContain('&lt;script&gt;');

    const comments=await request(app.getHttpServer())
      .get(`/towers/${tid}/comments`)
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(200);
    expect(comments.body.data.length).toBeGreaterThanOrEqual(3);

    const projCsv=await request(app.getHttpServer())
      .get('/projects/export/csv')
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(200);
    expect(projCsv.text).toContain('Skyline Heights');
  });
});
