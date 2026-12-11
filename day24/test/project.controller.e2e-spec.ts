import {INestApplication,ValidationPipe} from '@nestjs/common';
import {Test} from '@nestjs/testing';
import {JwtService} from '@nestjs/jwt';
import * as request from 'supertest';
import {AppModule} from '../src/app.module';
import {createTestUser} from './helpers';

describe('ProjectController (Integration)',()=>{
  let app:INestApplication;
  let jwtService:JwtService;
  let pmToken:string;
  let seToken:string;

  beforeAll(async()=>{
    const mod=await Test.createTestingModule({imports:[AppModule]}).compile();
    app=mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({whitelist:true,transform:true}));
    await app.init();

    jwtService=mod.get(JwtService);
    pmToken=createTestUser(jwtService,'PM').token;
    seToken=createTestUser(jwtService,'SE').token;
  });

  afterAll(async()=>{
    await app.close();
  });

  it('should return 401 when no JWT is sent',async()=>{
    await request(app.getHttpServer()).get('/projects').expect(401);
  });

  it('should return 403 when SE attempts PM-only POST /projects',async()=>{
    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${seToken}`)
      .send({name:'Blocked Tower'})
      .expect(403);
  });

  it('should return 400 when DTO validation fails',async()=>{
    await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'AB'})
      .expect(400);
  });

  it('should complete CRUD lifecycle (201 -> 200 -> 404)',async()=>{
    const createRes=await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'Skyline Heights',location:'Pune'})
      .expect(201);

    const id=createRes.body.id;
    expect(createRes.body.name).toBe('Skyline Heights');

    const listRes=await request(app.getHttpServer())
      .get('/projects')
      .set('Authorization',`Bearer ${seToken}`)
      .expect(200);
    expect(listRes.body.some((p:{id:string})=>p.id===id)).toBe(true);

    await request(app.getHttpServer())
      .put(`/projects/${id}`)
      .set('Authorization',`Bearer ${pmToken}`)
      .send({name:'Skyline Phase 2'})
      .expect(200);

    await request(app.getHttpServer())
      .delete(`/projects/${id}`)
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/projects/${id}`)
      .set('Authorization',`Bearer ${pmToken}`)
      .expect(404);
  });
});
