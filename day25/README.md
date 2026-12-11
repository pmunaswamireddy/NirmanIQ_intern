# Day 25 — Docker, Docker Compose & Local Dev Environment

Containerizes the NestJS API and orchestrates the full local backend stack:
1. **Multi-Stage Production `Dockerfile`**: Compiles TypeScript in `builder`, copies only `dist/` + `--omit=dev` dependencies into `node:20-alpine` (`runner`).
2. **Hot-Reload `Dockerfile.dev` & `docker-compose.yml`**: Runs `api`, `postgres` (with persistent volume + `docker/init.sql`), `redis`, `minio` (`:9000` / `:9001`), and `pgadmin` (`:5050`).
3. **Health Endpoint (`GET /health`)**: Probes PostgreSQL, Redis, and MinIO connectivity along with `uptimeSeconds`, `version`, and `timestamp`.

```bash
# Run full stack in Docker (when Docker Desktop is running)
cd day25 && docker compose up --build

# Build & run automated checks locally
npm run day25:build
npm run day25:test
npm run day25:start
```
