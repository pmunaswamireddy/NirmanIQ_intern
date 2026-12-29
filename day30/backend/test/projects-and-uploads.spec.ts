import {Test} from '@nestjs/testing';
import {EventEmitterModule} from '@nestjs/event-emitter';
import {BadRequestException,NotFoundException} from '@nestjs/common';
import {StoreService} from '../src/modules/store.service';
import {PiiSafeLogger} from '../src/common/pii-safe-logger';
import {ProjectsService,NotificationListener} from '../src/modules/projects.module';
import {UploadsService} from '../src/modules/uploads.module';
import {RealtimeService} from '../src/modules/realtime.module';
import {RedisService} from '../src/modules/redis.service';
import {MinioService} from '../src/modules/minio.service';

describe('ProjectsService & NotificationListener',()=>{
  let store:StoreService;
  let projects:ProjectsService;
  const pm={id:'u-pm-001',name:'Alex PM',email:'pm@example.com',role:'PM' as const};
  const se={id:'u-se-001',name:'Priya SE',email:'se@example.com',role:'SE' as const};

  beforeEach(async ()=>{
    const mod=await Test.createTestingModule({
      imports:[EventEmitterModule.forRoot()],
      providers:[StoreService,RedisService,MinioService,PiiSafeLogger,RealtimeService,ProjectsService,NotificationListener],
    }).compile();
    await mod.init();
    store=mod.get(StoreService);
    projects=mod.get(ProjectsService);
  });

  it('lists, searches, sorts, and paginates projects',()=>{
    const all=projects.listProjects({page:'1',limit:'2',sort:'progress',order:'desc'});
    expect(all.items).toHaveLength(2);
    expect(all.total).toBe(3);
    expect(all.items[0].progress).toBeGreaterThanOrEqual(all.items[1].progress);

    const filtered=projects.listProjects({search:'skyline',status:'ACTIVE'});
    expect(filtered.items).toHaveLength(1);
    expect(filtered.items[0].name).toBe('Skyline Heights');
  });

  it('creates, updates, adds tower, and deletes project with cascade',()=>{
    const created=projects.createProject({name:'<b>New Site</b>',location:'Kochi',initialTowers:1},pm);
    expect(created.name).toBe('&lt;b&gt;New Site&lt;/b&gt;');
    expect(created.towerCount).toBe(1);

    const updated=projects.updateProject(created.id,{name:'Clean Site',status:'ACTIVE'},pm);
    expect(updated.name).toBe('Clean Site');
    expect(updated.status).toBe('ACTIVE');

    const tower=projects.createTower(created.id,{name:'Tower Z',floorCount:2},pm);
    expect(tower.floorCount).toBe(2);

    const detail=projects.getProject(created.id);
    expect(detail.towers).toHaveLength(2);

    const removed=projects.deleteProject(created.id,pm);
    expect(removed.deleted).toBe(true);
    expect(()=>projects.getProject(created.id)).toThrow(NotFoundException);
    expect(()=>projects.deleteProject('missing',pm)).toThrow(NotFoundException);
  });

  it('updates floor progress, recalculates tower/project, and invalidates cache',()=>{
    const firstStats=projects.getDashboardStats() as {cacheHit:boolean;totalProjects:number};
    expect(firstStats.cacheHit).toBe(false);
    const secondStats=projects.getDashboardStats() as {cacheHit:boolean};
    expect(secondStats.cacheHit).toBe(true);

    const tower=store.towers[0];
    const floor=store.floors.find((f)=>f.towerId===tower.id)!;
    const prevLogCount=store.activityLogs.length;

    const updated=projects.updateFloorProgress(floor.id,100,se);
    expect(updated.status).toBe('COMPLETED');
    expect(store.activityLogs.length).toBeGreaterThan(prevLogCount);

    const afterStats=projects.getDashboardStats() as {cacheHit:boolean};
    expect(afterStats.cacheHit).toBe(false);

    expect(()=>projects.updateFloorProgress(floor.id,Number.NaN,se)).toThrow(BadRequestException);
    expect(()=>projects.updateFloorProgress('bad-id',50,se)).toThrow(NotFoundException);
    expect(projects.getTower(tower.id).floors.length).toBeGreaterThan(0);
    expect(projects.getActivityLogs({page:'1',limit:'5'}).items.length).toBeGreaterThan(0);
  });
});

describe('UploadsService',()=>{
  let store:StoreService;
  let uploads:UploadsService;
  const se={id:'u-se-001',name:'Priya SE',email:'se@example.com',role:'SE' as const};

  beforeEach(async ()=>{
    const mod=await Test.createTestingModule({
      imports:[EventEmitterModule.forRoot()],
      providers:[StoreService,RedisService,MinioService,PiiSafeLogger,RealtimeService,UploadsService,NotificationListener],
    }).compile();
    await mod.init();
    store=mod.get(StoreService);
    uploads=mod.get(UploadsService);
  });

  it('blocks bad MIME types, extensions, oversized files, and unknown projects',()=>{
    const pid=store.projects[0].id;
    expect(()=>uploads.initUpload('missing',{filename:'a.jpg',mimeType:'image/jpeg',kind:'evidence',totalSize:100})).toThrow(NotFoundException);
    expect(()=>uploads.initUpload(pid,{filename:'a.exe',mimeType:'application/octet-stream',kind:'evidence',totalSize:100})).toThrow(BadRequestException);
    expect(()=>uploads.initUpload(pid,{filename:'a.exe',mimeType:'image/jpeg',kind:'evidence',totalSize:100})).toThrow(BadRequestException);
    expect(()=>uploads.initUpload(pid,{filename:'huge.jpg',mimeType:'image/jpeg',kind:'evidence',totalSize:12*1024*1024})).toThrow(BadRequestException);
  });

  it('sanitizes traversal filename, enforces Upload-Offset, and transitions to processed',async ()=>{
    const pid=store.projects[0].id;
    const init=uploads.initUpload(pid,{
      filename:'../../secret/slab-pour.jpg',
      mimeType:'image/jpeg',
      kind:'evidence',
      totalSize:1000,
    });
    expect(init.filename).toBe('slab-pour.jpg');

    await expect(uploads.uploadChunk(pid,init.id,'500',500,se)).rejects.toThrow(BadRequestException);
    const p1=await uploads.uploadChunk(pid,init.id,'0',400,se);
    expect(p1.offset).toBe(400);
    expect(p1.status).toBe('uploading');

    const p2=await uploads.uploadChunk(pid,init.id,'400',600,se);
    expect(p2.offset).toBe(1000);
    expect(p2.status).toBe('processing');

    await new Promise((r)=>setTimeout(r,30));
    const done=uploads.getUpload(init.id);
    expect(done.status).toBe('processed');
    expect(done.thumbnailUrl).toBe(`/uploads/${init.id}/file`);
    expect(uploads.listProjectEvidence(pid)).toHaveLength(1);
    expect(()=>uploads.getUpload('missing')).toThrow(NotFoundException);
  });
});
