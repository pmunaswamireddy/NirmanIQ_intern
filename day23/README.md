# Day 23 — File Uploads (tus.io), Job Queues & Pagination

Implements construction-site upload resilience, background job processing, and search/pagination APIs:
1. **Upload Validation** (`src/upload.validator.ts`): Enforces MIME + extension + size limits (Video: 15 MB `.mp4`/`.webm`; Evidence: 10 MB `.jpg`/`.png`/`.pdf`).
2. **Resumable Chunked Upload + MinIO Config** (`src/tus-upload.service.ts`, `docker-compose.yml`): Implements create &rarr; offset `PATCH` chunks &rarr; complete with S3-compatible MinIO download URLs.
3. **Background File-Processing Queue** (`src/file-queue.service.ts`): Offloads thumbnail/metadata processing asynchronously and marks completed uploads as `processed`.
4. **Pagination, Search & Filters** (`src/projects-query.service.ts`): Returns `{ data, pagination: { total, page, limit, totalPages } }` with `search`, `status`, `startDate`, and sorting.

---

## Folder & Files
- `src/main.ts` — Boots NestJS on port `3023`.
- `src/app.module.ts` — Wires `AppController` and all services.
- `src/app.controller.ts` — Exposes upload and paginated project routes below.
- `src/upload.validator.ts` — Video (15 MB) & evidence (10 MB) MIME/extension checks.
- `src/tus-upload.service.ts` — Resumable chunk offset tracking + MinIO URL builder.
- `src/file-queue.service.ts` — `file-processing` async queue updating status to `processed`.
- `src/projects-query.service.ts` — Offset + cursor pagination, search, status, and date filtering.
- `docker-compose.yml` — Redis 7 + MinIO (`:9000` / `:9001`).

---

## Commands
```bash
npm run day23:build
npm run day23:test
npm run day23:start
```

---

## Testing Day 23 APIs with Hoppscotch

* **API Base URL**: `http://localhost:3023`

### 1. Offset Pagination & Sorting
* **Method**: `GET`
* **URL**: `http://localhost:3023/projects?page=1&limit=5&sort=createdAt&order=desc`
* **Expected (`200 OK`)**: Returns `data` (5 items) and `pagination: { total: 25, page: 1, limit: 5, totalPages: 5 }`.
* Try changing `page=2&limit=10` or `sort=progress&order=asc`.

### 2. Combined Search, Status & Date Filter + Pagination
* **Method**: `GET`
* **URL**: `http://localhost:3023/projects?search=tower&status=ACTIVE&startDate=2024-06-01&page=1&limit=10`
* **Expected (`200 OK`)**: Returns matching `Tower Block` projects created on or after `2024-06-01` with `ACTIVE` status.

### 3. Resumable Upload Lifecycle (Multi-Chunk `POST -> PATCH -> PATCH -> GET`)
1. **Create Upload Session:**
   - **Method**: `POST`
   - **URL**: `http://localhost:3023/projects/prj-1/evidence/upload`
   - **Headers**: `Content-Type: application/json`
   - **Body**:
     ```json
     { "filename": "slab-check.jpg", "mimeType": "image/jpeg", "sizeBytes": 11 }
     ```
   - **Copy `uploadId`** from response (`offset: 0`, `downloadUrl` pointing to MinIO).
2. **Send Chunk 1 (6 bytes: `"hello "`):**
   - **Method**: `PATCH`
   - **URL**: `http://localhost:3023/projects/prj-1/evidence/upload/<UPLOAD_ID>`
   - **Headers**: `Content-Type: application/json`, `upload-offset: 0`
   - **Body**: `{ "chunkText": "hello " }`
   - **Expected (`200 OK`)**: `offset: 6`, `status: "uploading"`.
3. **Send Chunk 2 (5 bytes: `"world"`):**
   - **Method**: `PATCH`
   - **URL**: `http://localhost:3023/projects/prj-1/evidence/upload/<UPLOAD_ID>`
   - **Headers**: `Content-Type: application/json`, `upload-offset: 6`
   - **Body**: `{ "chunkText": "world" }`
   - **Expected (`200 OK`)**: `offset: 11`, `status: "uploaded"` (queues `file-processing` job).
4. **Check Background Job Completion:**
   - **Method**: `GET`
   - **URL**: `http://localhost:3023/uploads/<UPLOAD_ID>`
   - **Expected (`200 OK`)**: `status: "processed"` with generated `thumbnailUrl`.

### 4. Validation & Offset Error Cases (`400` & `409`)
* **Invalid extension/MIME (`400`)**: `POST /projects/prj-1/evidence/upload` with `{ "filename": "virus.exe", "mimeType": "application/octet-stream", "sizeBytes": 100 }`
* **Oversize evidence > 10 MB (`400`)**: `{ "filename": "big.pdf", "mimeType": "application/pdf", "sizeBytes": 12000000 }`
* **Oversize video > 15 MB (`400`)**: `{ "filename": "site.mp4", "mimeType": "video/mp4", "sizeBytes": 17000000 }`
* **Wrong chunk offset (`409 Conflict`)**: Send `PATCH` with `upload-offset: 0` when the server expects `6`.
