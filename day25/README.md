# Day 25 — Docker, Docker Compose & Friday Demo Stack

Containerizes the NestJS API and orchestrates the full local backend stack + Friday Demo API:
1. **Multi-Stage Production `Dockerfile`**: Compiles TypeScript in `builder`, copies only `dist/` + `--omit=dev` dependencies into `node:20-alpine` (`runner`).
2. **Hot-Reload `Dockerfile.dev` & `docker-compose.yml`**: Runs `api` (`:3025`), `postgres` (`:5432` + `docker/init.sql`), `redis` (`:6379`), `minio` (`:9000` / `:9001`), and `pgadmin` (`:5050`).
3. **Health Endpoint (`GET /health`)**: Probes PostgreSQL, Redis, and MinIO connectivity along with `uptimeSeconds`, `version`, and `timestamp`.
4. **Complete Friday Demo API (`src/demo.module.ts`)**: Auth (`POST /auth/login`), Role-protected Project CRUD + Pagination (`GET/POST/PUT/DELETE /projects`), resumable `tus`-style chunked upload (`POST/PATCH /projects/:id/evidence/upload`), and background job processing (`GET /uploads/:uploadId`).

---

## Folder & Files
- `src/main.ts` — Boots NestJS API on `http://localhost:3025`.
- `src/app.module.ts` — Imports `DemoModule` and registers `HealthController` + `HealthService`.
- `src/health.service.ts` — `GET /health` probing Postgres (`5432`), Redis (`6379`), MinIO (`9000`).
- `src/demo.module.ts` — `DemoController`, `DemoStoreService`, `JwtGuard`, `RolesGuard`.
- `Dockerfile` / `Dockerfile.dev` — Production multi-stage image & hot-reload dev image.
- `docker-compose.yml` & `docker/init.sql` — Full local services + Postgres schema/seed SQL.

*(Note: `http://localhost:3025/` has no root route so it returns `404`. Use the exact routes below!)*

---

## Hoppscotch API Calls (`http://localhost:3025`)

Start server with `npm run day25:start` (or `cd day25 && docker compose up --build`).

### 1. Health Check
- **`GET`** `http://localhost:3025/health` &rarr; Returns `{ status, services: { database, redis, minio }, uptimeSeconds, version, timestamp }`.

### 2. Auth Login (Get JWT Token)
- **`POST`** `http://localhost:3025/auth/login`
  - Header: `Content-Type: application/json`
  - PM Body: `{"email":"pm@example.com","password":"Password123!"}`
  - SE Body: `{"email":"se@example.com","password":"Password123!"}`
  - Copy the `accessToken` from the response and set Header **`Authorization: Bearer <ACCESS_TOKEN>`** on all requests below.

### 3. Projects CRUD + Pagination + RBAC
| Method | URL | Auth / Role | JSON Body |
|---|---|---|---|
| `GET` | `http://localhost:3025/projects?page=1&limit=10&search=Skyline` | `PM` or `SE` | — *(Without token returns `401`)* |
| `POST` | `http://localhost:3025/projects` | **`PM` only** (`SE` gets `403`) | `{"name":"Harbor Tower","status":"ACTIVE"}` |
| `PUT` | `http://localhost:3025/projects/1` | **`PM` only** | `{"name":"Skyline Updated","status":"COMPLETED"}` |
| `DELETE` | `http://localhost:3025/projects/1` | **`PM` only** | — |

### 4. tus.io Resumable Upload (MinIO URL) + Background Job Queue
1. **Start Upload (`POST`)**:
   - URL: `http://localhost:3025/projects/1/evidence/upload`
   - Headers: `Authorization: Bearer <TOKEN>`, `Content-Type: application/json`
   - Body: `{"filename":"site.jpg","mimeType":"image/jpeg","sizeBytes":11}`
   - Copy `id` (`<UPLOAD_ID>`) from the response.
2. **Send Chunk (`PATCH`)**:
   - URL: `http://localhost:3025/projects/1/evidence/upload/<UPLOAD_ID>`
   - Headers: `Authorization: Bearer <TOKEN>`, `Content-Type: application/json`, **`upload-offset: 0`**
   - Body: `{"chunkText":"hello world"}`
3. **Verify Background Job Completed (`GET`)**:
   - URL: `http://localhost:3025/uploads/<UPLOAD_ID>`
   - Headers: `Authorization: Bearer <TOKEN>`
   - Returns `status: "processed"` and `thumbnailUrl` (`http://localhost:9000/buildtrack-uploads/thumbs/...`).

---

## Commands
```bash
# Run full stack in Docker (when Docker Desktop is running)
cd day25 && docker compose up --build

# Run automated tests locally (7/7 checks: Docker configs + /health + full Friday Demo API)
npm run day25:test

# Start API standalone on port 3025
npm run day25:start
```
