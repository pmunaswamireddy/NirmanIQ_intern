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

## Hoppscotch / API Endpoints (`http://localhost:3023`)

Start server first: `npm run day23:start`

| Method | URL | Headers | JSON Body / Notes |
|---|---|---|---|
| `GET` | `http://localhost:3023/projects?page=1&limit=5&sort=createdAt&order=desc` | — | Returns `{ data, pagination: { total, page, limit, totalPages } }`. |
| `GET` | `http://localhost:3023/projects?search=tower&status=ACTIVE&startDate=2024-06-01` | — | Filters by search text, status, and `startDate`. |
| `POST` | `http://localhost:3023/projects/prj-1/evidence/upload` | `Content-Type: application/json` | `{"filename":"site.jpg","mimeType":"image/jpeg","sizeBytes":11}` &rarr; returns `uploadId`. *(Try `bad.exe` to test `400` validation!)* |
| `PATCH` | `http://localhost:3023/projects/prj-1/evidence/upload/<UPLOAD_ID>` | `Content-Type: application/json`<br>`upload-offset: 0` | `{"chunkText":"hello world"}` &rarr; marks `uploaded` and queues background job. |
| `GET` | `http://localhost:3023/uploads/<UPLOAD_ID>` | — | After ~1 sec, returns `status: "processed"` + `thumbnailUrl`. |

---

## Commands
```bash
npm run day23:build
npm run day23:test
npm run day23:start
```
