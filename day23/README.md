# Day 23 — File Uploads (tus.io), Job Queues & Pagination

Implements construction-site upload resilience, background job processing, and search/pagination APIs:
1. **Upload Validation** (`src/upload.validator.ts`): Enforces MIME + extension + size limits (Video: 15 MB `.mp4`/`.webm`; Evidence: 10 MB `.jpg`/`.png`/`.pdf`).
2. **Resumable Chunked Upload + MinIO Config** (`src/tus-upload.service.ts`, `docker-compose.yml`): Implements create $\rightarrow$ offset `PATCH` chunks $\rightarrow$ complete with S3-compatible MinIO download URLs.
3. **Background File-Processing Queue** (`src/file-queue.service.ts`): Offloads thumbnail/metadata processing asynchronously and marks completed uploads as `processed`.
4. **Pagination, Search & Filters** (`src/projects-query.service.ts`): Returns `{ data, pagination: { total, page, limit, totalPages } }` with `search`, `status`, `startDate`, and sorting.

```bash
npm run day23:build
npm run day23:test
npm run day23:start
```
