# Day 30 — Checkpoint Assessment #2: BuildTrack Construction Progress Tracker

Production-hardened full-stack Construction Progress Tracker built with **NestJS**, **Next.js App Router (`16.5.0`)**, **PostgreSQL**, **Redis**, **MinIO**, **Docker Compose**, **Recharts**, **React Query**, **React Hook Form + Zod**, **Zustand**, **Sonner**, **Swagger**, **Jest/Supertest**, and **Vitest/RTL**.

## Quick Start

### Option A: Local Dev (No Docker Required)
Backend falls back cleanly to seeded in-memory data while still probing Postgres/Redis/MinIO TCP ports in `GET /health`.

```powershell
# From repo root
npm.cmd run day30:backend
npm.cmd run day30:frontend
```

- Frontend: `http://localhost:3030`
- Backend API: `http://localhost:3031`
- Swagger UI: `http://localhost:3031/api/docs`
- Health check: `http://localhost:3031/health`

### Option B: Full Stack with Docker Compose
Requires Docker Desktop running:

```powershell
cd day30
docker compose up --build
```

Services: `postgres:16-alpine` (`:5432`), `redis:7-alpine` (`:6379`), `minio/minio` (`:9000`, console `:9001`), `backend` (`:3031`), `frontend` (`:3030`).

## Demo Credentials
| Role | Email | Password | Permissions |
| --- | --- | --- | --- |
| Project Manager (`PM`) | `pm@example.com` | `Password123!` | View all, create/edit/delete projects & towers, update floors, upload evidence |
| Site Engineer (`SE`) | `se@example.com` | `Password123!` | View projects/towers/dashboard, update floor progress, upload evidence |
| Project Engineer (`PE`) | `pe@example.com` | `Password123!` | View projects/towers/dashboard, update floor progress, upload evidence |

## Running Tests & Builds
```powershell
npm.cmd run day30:build
npm.cmd run day30:test
npm.cmd run day30:cov:backend
npm.cmd run day30:cov:frontend
```

## Security & Tamper-Proof Highlights
See [SECURITY_BREAK_TEST_REPORT.md](./SECURITY_BREAK_TEST_REPORT.md) for every adversarial browser DevTools Console and API break-test scenario and the exact code protecting against it.
