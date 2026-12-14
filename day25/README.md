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

## Commands
```bash
# Run full stack in Docker (when Docker Desktop is running)
cd day25 && docker compose up --build

# Run automated tests locally (7/7 checks: Docker configs + /health + full Friday Demo API)
npm run day25:test

# Start API standalone on port 3025
npm run day25:start
```

### Docker Compose Commands Reference

| Command | What It Does | When to Use It |
|---|---|---|
| `docker compose up` | Pulls/builds images, starts all containers, and streams live logs in your terminal. | First run or watching live logs (`Ctrl+C` stops). |
| `docker compose up -d` | Runs all containers in **detached (background)** mode. | Normal daily development. |
| `docker compose up --build` | Rebuilds the `api` image before starting containers. | After editing `package.json` or `Dockerfile`. |
| `docker compose down` | Stops and removes containers/network while **keeping** `pg_data` & `minio_data` volumes. | Stopping work while keeping your database data. |
| `docker compose down -v` | Stops/removes containers **AND deletes volumes** (`pg_data`, `minio_data`). | Resetting Postgres cleanly to re-run `docker/init.sql`. |
| `docker compose ps` | Lists status and ports of every service. | Checking if `api`, `postgres`, `redis`, `minio` are running. |
| `docker compose logs -f api` | Streams live logs for a single service (`api`, `postgres`, etc.). | Debugging NestJS or DB logs when using `-d`. |
| `docker compose exec postgres psql -U buildtrack_user -d buildtrack_db` | Opens interactive PostgreSQL SQL shell inside `postgres`. | Querying tables (`SELECT * FROM projects;`) directly. |

---

## Testing Day 25 APIs with Hoppscotch

* **API Base URL**: `http://localhost:3025`

### 1. Health Check (Postgres, Redis & MinIO Probes)
* **Method**: `GET`
* **URL**: `http://localhost:3025/health`
* **Expected (`200 OK`)**:
  ```json
  {
    "status": "degraded",
    "services": { "database": "down", "redis": "down", "minio": "down" },
    "uptimeSeconds": 12.34,
    "version": "1.0.0",
    "timestamp": "..."
  }
  ```
  *(When running via `docker compose up`, all three services report `"up"` and `"status": "healthy"`.)*

### 2. Auth Login (Get JWT Token)
* **Method**: `POST`
* **URL**: `http://localhost:3025/auth/login`
* **Headers**: `Content-Type: application/json`
* **PM Body** *(full CRUD + view)*:
  ```json
  { "email": "pm@example.com", "password": "Password123!" }
  ```
* **SE Body** *(view + upload only)*:
  ```json
  { "email": "se@example.com", "password": "Password123!" }
  ```
* **Action**: Copy `accessToken` and set **Authorization &rarr; Bearer `<accessToken>`** on all requests below.

### 3. List Projects with Pagination & Search
* **Method**: `GET`
* **URL**: `http://localhost:3025/projects?page=1&limit=10&search=Skyline`
* **Authorization**: Bearer `<accessToken>` (`PM` or `SE`)
* **Test Unauthenticated (`401 Unauthorized`)**: Clear Authorization header and send again.

### 4. Create / Update / Delete Project (PM Only — RBAC)
* **Create (`POST`)**: `http://localhost:3025/projects`
  - **Authorization**: Bearer `<pmToken>` (`SE` token returns `403 Forbidden`)
  - **Headers**: `Content-Type: application/json`
  - **Body**: `{ "name": "Harbor Tower", "status": "ACTIVE" }`
* **Update (`PUT`)**: `http://localhost:3025/projects/1`
  - **Body**: `{ "name": "Skyline Updated", "status": "COMPLETED" }`
* **Delete (`DELETE`)**: `http://localhost:3025/projects/1`

### 5. tus.io Resumable Upload + Background Job Queue
1. **Start Upload (`POST`)**:
   - **URL**: `http://localhost:3025/projects/1/evidence/upload`
   - **Authorization**: Bearer `<accessToken>`
   - **Headers**: `Content-Type: application/json`
   - **Body**: `{ "filename": "site.jpg", "mimeType": "image/jpeg", "sizeBytes": 11 }`
   - Copy `id` (`<UPLOAD_ID>`) from the response.
2. **Send Chunk (`PATCH`)**:
   - **URL**: `http://localhost:3025/projects/1/evidence/upload/<UPLOAD_ID>`
   - **Authorization**: Bearer `<accessToken>`
   - **Headers**: `Content-Type: application/json`, **`upload-offset: 0`**
   - **Body**: `{ "chunkText": "hello world" }`
3. **Check Processed Result (`GET`)**:
   - **URL**: `http://localhost:3025/uploads/<UPLOAD_ID>`
   - **Authorization**: Bearer `<accessToken>`
   - **Expected (`200 OK`)**: `status: "processed"` with MinIO `url` and `thumbnailUrl`.
