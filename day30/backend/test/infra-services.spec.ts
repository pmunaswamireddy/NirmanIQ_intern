import {Test} from '@nestjs/testing';
import {EventEmitterModule} from '@nestjs/event-emitter';
import {encodeRespCommand,parseRespReply,RedisService} from '../src/modules/redis.service';
import {buildSigV4Headers,MinioService} from '../src/modules/minio.service';
import {StoreService} from '../src/modules/store.service';
import {RealtimeService} from '../src/modules/realtime.module';
import {ProjectsService} from '../src/modules/projects.module';
import {UploadsService,matchesMagicBytes} from '../src/modules/uploads.module';
import {PiiSafeLogger} from '../src/common/pii-safe-logger';

describe('Redis RESP protocol helpers',()=>{
  it('encodes commands and parses replies including fragmented bulk strings and arrays',()=>{
    const encoded=encodeRespCommand(['LPUSH','queue:file-processing','{"id":"1"}']);
    expect(encoded.toString('utf8')).toBe('*3\r\n$5\r\nLPUSH\r\n$21\r\nqueue:file-processing\r\n$10\r\n{"id":"1"}\r\n');

    expect(parseRespReply(Buffer.from('+PONG\r\n'))).toEqual({value:'PONG',nextOffset:7});
    expect(parseRespReply(Buffer.from(':42\r\n'))).toEqual({value:42,nextOffset:5});
    expect(parseRespReply(Buffer.from('$-1\r\n'))).toEqual({value:null,nextOffset:5});

    // Incomplete chunk returns null until remaining bytes arrive
    expect(parseRespReply(Buffer.from('$5\r\nhel'))).toBeNull();
    expect(parseRespReply(Buffer.from('$5\r\nhello\r\n'))).toEqual({value:'hello',nextOffset:11});

    expect(parseRespReply(Buffer.from('*2\r\n$2\r\nhi\r\n:7\r\n'))).toEqual({value:['hi',7],nextOffset:16});
  });
});

describe('MinIO AWS SigV4 signing',()=>{
  it('generates valid AWS4-HMAC-SHA256 Authorization and payload hash headers',()=>{
    const headers=buildSigV4Headers({
      method:'PUT',
      hostHeader:'minio:9000',
      canonicalUri:'/construction-evidence/p1/slab.jpg',
      payload:Buffer.from('binary-image-bytes'),
      accessKey:'testkey',
      secretKey:'testsecret',
      region:'us-east-1',
      contentType:'image/jpeg',
      now:new Date('2026-12-30T10:00:00Z'),
    });
    expect(headers['x-amz-date']).toBe('20261230T100000Z');
    expect(headers['x-amz-content-sha256']).toHaveLength(64);
    expect(headers['Content-Type']).toBe('image/jpeg');
    expect(headers.Authorization).toContain('AWS4-HMAC-SHA256 Credential=testkey/20261230/us-east-1/s3/aws4_request');
    expect(headers.Authorization).toContain('SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date');
  });
});

describe('Real binary chunk upload & authenticated download',()=>{
  it('reassembles real base64 chunks and serves exact original bytes',async ()=>{
    const mod=await Test.createTestingModule({
      imports:[EventEmitterModule.forRoot()],
      providers:[StoreService,RedisService,MinioService,PiiSafeLogger,RealtimeService,UploadsService],
    }).compile();
    await mod.init();

    const store=mod.get(StoreService);
    const uploads=mod.get(UploadsService);
    const se={id:'u-se-001',name:'Priya SE',email:'se@example.com',role:'SE' as const};

    const original=Buffer.from('%PDF-1.4 real inspection report binary content 1234567890');
    const mid=Math.ceil(original.length/2);
    const part1=original.subarray(0,mid);
    const part2=original.subarray(mid);

    const pid=store.projects[0].id;
    const init=uploads.initUpload(pid,{
      filename:'slab-report.pdf',
      mimeType:'application/pdf',
      kind:'evidence',
      totalSize:original.length,
    },se);

    await uploads.uploadChunk(pid,init.id,'0',part1.length,se,part1.toString('base64'));
    await uploads.uploadChunk(pid,init.id,String(part1.length),part2.length,se,part2.toString('base64'));
    await new Promise((r)=>setTimeout(r,30));

    const downloaded=await uploads.getUploadFile(init.id);
    expect(downloaded.rec.status).toBe('processed');
    expect(downloaded.contentType).toBe('application/pdf');
    expect(downloaded.buffer.equals(original)).toBe(true);

    const stats=await uploads.getQueueStats();
    expect(stats.processedJobs).toBe(1);

    await mod.close();
  });

  it('rejects spoofed magic bytes, invalid base64, and chunk overflow attacks',async ()=>{
    expect(matchesMagicBytes('image/jpeg',Buffer.from([0xff,0xd8,0xff,0xe0]))).toBe(true);
    expect(matchesMagicBytes('image/jpeg',Buffer.from('MZ-fake-exe'))).toBe(false);
    expect(matchesMagicBytes('application/pdf',Buffer.from('%PDF-1.7'))).toBe(true);
    expect(matchesMagicBytes('image/png',Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))).toBe(true);
    expect(matchesMagicBytes('video/webm',Buffer.from([0x1a,0x45,0xdf,0xa3]))).toBe(true);

    const mod=await Test.createTestingModule({
      imports:[EventEmitterModule.forRoot()],
      providers:[StoreService,RedisService,MinioService,PiiSafeLogger,RealtimeService,UploadsService,ProjectsService],
    }).compile();
    await mod.init();

    const store=mod.get(StoreService);
    const uploads=mod.get(UploadsService);
    const projects=mod.get(ProjectsService);
    const minio=mod.get(MinioService);
    const se={id:'u-se-001',name:'Priya SE',email:'se@example.com',role:'SE' as const};
    const pm={id:'u-pm-001',name:'Alex PM',email:'pm@example.com',role:'PM' as const};
    const pid=store.projects[0].id;

    // 1. Spoofed EXE disguised as JPEG
    const exe=Buffer.from('MZ-not-really-a-jpeg-image');
    const spoof=uploads.initUpload(pid,{filename:'photo.jpg',mimeType:'image/jpeg',kind:'evidence',totalSize:exe.length},se);
    await expect(uploads.uploadChunk(pid,spoof.id,'0',exe.length,se,exe.toString('base64'))).rejects.toThrow(/signature/i);
    expect(store.uploads.has(spoof.id)).toBe(false);

    // 2. Chunk overflow & invalid base64
    const over=uploads.initUpload(pid,{filename:'tiny.pdf',mimeType:'application/pdf',kind:'evidence',totalSize:8},se);
    await expect(uploads.uploadChunk(pid,over.id,'0',4,se,'!!!not-base64!!!')).rejects.toThrow(/base64/i);
    const tooBig=Buffer.from('%PDF-1.7-too-much-data');
    await expect(uploads.uploadChunk(pid,over.id,'0',tooBig.length,se,tooBig.toString('base64'))).rejects.toThrow(/overflow/i);

    // 3. Deleting a project cleans up its MinIO objects
    const deleteSpy=jest.spyOn(minio,'deleteObject');
    const createdProj=projects.createProject({name:'Cleanup Site',location:'Pune',initialTowers:0},pm);
    const realPdf=Buffer.from('%PDF-1.4 cleanup test');
    const up=uploads.initUpload(createdProj.id,{filename:'doc.pdf',mimeType:'application/pdf',kind:'evidence',totalSize:realPdf.length},se);
    await uploads.uploadChunk(createdProj.id,up.id,'0',realPdf.length,se,realPdf.toString('base64'));
    projects.deleteProject(createdProj.id,pm);
    expect(deleteSpy).toHaveBeenCalledWith(`${createdProj.id}/${up.id}-doc.pdf`);

    await mod.close();
  });
});
