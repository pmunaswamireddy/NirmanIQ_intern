const assert=require('assert');
const {validateUploadMetadata,VIDEO_MAX_BYTES,EVIDENCE_MAX_BYTES}=require('./dist/upload.validator');
const {FileQueueService}=require('./dist/file-queue.service');
const {TusUploadService}=require('./dist/tus-upload.service');
const {ProjectsQueryService}=require('./dist/projects-query.service');

async function run(){
  console.log('--- DAY 23: RESUMABLE UPLOADS, QUEUES & PAGINATION TESTS ---');

  // 1. Server-side file validation (MIME + extension + size limits)
  assert.strictEqual(validateUploadMetadata('slab.mp4','video/mp4',5*1024*1024),'video');
  assert.strictEqual(validateUploadMetadata('photo.jpg','image/jpeg',2*1024*1024),'evidence');
  assert.throws(()=>validateUploadMetadata('bad.exe','application/x-msdownload',100),/Unsupported file type/);
  assert.throws(()=>validateUploadMetadata('huge.mp4','video/mp4',VIDEO_MAX_BYTES+1),/15 MB limit/);
  assert.throws(()=>validateUploadMetadata('huge.pdf','application/pdf',EVIDENCE_MAX_BYTES+1),/10 MB limit/);
  console.log('✓ 1. Video (15MB) and Evidence (10MB) MIME/extension/size validation verified');

  // 2. Resumable tus-style chunked upload (create -> patch chunk 1 -> patch chunk 2 -> queued -> processed)
  const queue=new FileQueueService();
  const tus=new TusUploadService(queue);
  const chunk1=Buffer.from('hello ');
  const chunk2=Buffer.from('world');
  const total=chunk1.length+chunk2.length;

  const session=tus.createUpload('prj-1','site.jpg','image/jpeg',total);
  assert.strictEqual(session.offset,0);
  assert(session.downloadUrl.includes('http://localhost:9000/buildtrack-uploads/prj-1/'));

  const p1=await tus.patchChunk(session.uploadId,0,chunk1);
  assert.strictEqual(p1.offset,6);
  assert.strictEqual(p1.status,'uploading');

  // Offset mismatch must reject with ConflictException
  await assert.rejects(()=>tus.patchChunk(session.uploadId,0,chunk2),/Offset mismatch/);

  const p2=await tus.patchChunk(session.uploadId,6,chunk2);
  assert.strictEqual(p2.offset,total);
  assert.strictEqual(p2.status,'uploaded');

  // Wait for background queue worker to mark processed
  await new Promise((r)=>setTimeout(r,80));
  const doneMeta=tus.getUpload(session.uploadId);
  assert.strictEqual(doneMeta.status,'processed');
  assert(doneMeta.thumbnailUrl.includes('/thumbs/'));
  console.log('✓ 2. Resumable chunked upload + file-processing background job verified');

  // 3. Offset pagination + search + status + startDate filter
  const pq=new ProjectsQueryService();
  const page1=pq.findOffsetPaginated({page:1,limit:10,sort:'createdAt',order:'desc'});
  assert.strictEqual(page1.data.length,10);
  assert.strictEqual(page1.pagination.total,25);
  assert.strictEqual(page1.pagination.totalPages,3);

  const filtered=pq.findOffsetPaginated({page:1,limit:10,search:'tower',status:'ACTIVE',startDate:'2024-06-01'});
  assert(filtered.data.every((p)=>p.name.toLowerCase().includes('tower')&&p.status==='ACTIVE'&&p.createdAt>='2024-06-01'));
  console.log(`✓ 3. Offset pagination & search/status/startDate filtering verified (${filtered.pagination.total} matches)`);

  // 4. Cursor pagination check
  const c1=pq.findCursorPaginated(undefined,5);
  const c2=pq.findCursorPaginated(c1.nextCursor,5);
  assert.strictEqual(c1.data.length,5);
  assert.strictEqual(c2.data[0].id,'prj-6');
  console.log('✓ 4. Cursor-based pagination verified (4/4)');
}

run().catch((e)=>{console.error(e);process.exit(1);});
