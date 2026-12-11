# Day 25 — Docker, Docker Compose & Friday Demo Stack

Containerizes the NestJS API and orchestrates the full local backend stack + Friday Demo API:
1. **Multi-Stage Production `Dockerfile`**: Compiles TypeScript in `builder`, copies only `dist/` + `--omit=dev` dependencies into `node:20-alpine` (`runner`).
2. **Hot-Reload `Dockerfile.dev` & `docker-compose.yml`**: Runs `api` (`:3025`), `postgres` (`:5432` + `docker/init.sql`), `redis` (`:6379`), `minio` (`:9000` / `:9001`), and `pgadmin` (`:5050`).
3. **Health Endpoint (`GET /health`)**: Probes PostgreSQL, Redis, and MinIO connectivity along with `uptimeSeconds`, `version`, and `timestamp`.
4. **Complete Friday Demo API (`src/demo.module.ts`)**: Auth (`POST /auth/login`), Role-protected Project CRUD + Pagination (`GET/POST/PUT/DELETE /projects`), resumable `tus`-style chunked upload (`POST/PATCH /projects/:id/evidence/upload`), and background job processing (`GET /uploads/:uploadId`).

```bash
# Run full stack in Docker (when Docker Desktop is running)
cd day25 && docker compose up --build

# Run automated tests locally (7/7 checks: Docker configs + /health + full Friday Demo API)
npm run day25:test

# Start API standalone on port 3025
npm run day25:start
```
