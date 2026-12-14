# Day 22 — Database Advanced: Relations, Queries, Caching & Performance

Implements advanced TypeORM database patterns, caching, and atomic transactions:
1. **6-Entity Relations Graph** (`src/entities.ts`): `User`, `Project`, `Tower`, `Floor`, `ProgressEntry`, `Comment` with `@OneToMany`, `@ManyToOne`, `@ManyToMany` (`@JoinTable`), and `@Index()`.
2. **Optimized QueryBuilder** (`src/dashboard.service.ts`): `buildProjectsSummaryQuery` aggregates tower counts, latest progress, and assigned PE name in a single SQL query (no N+1).
3. **5-Minute TTL Caching** (`src/cache.service.ts`): Caches dashboard stats and invalidates on write (`recordProgress` / `transferProject`).
4. **Atomic Transfer Transaction** (`POST /projects/:id/transfer`): Uses TypeORM `QueryRunner` (`startTransaction`, `commitTransaction`, `rollbackTransaction`, `release`).

---

## Folder & Files
- `src/main.ts` — Boots NestJS on port `3022`.
- `src/app.module.ts` — Wires `ProjectsController`, `DashboardService`, `DashboardCacheService`.
- `src/entities.ts` — TypeORM 6-entity relations + indexes.
- `src/cache.service.ts` — 5-minute TTL cache with `invalidatePrefix()`.
- `src/dashboard.service.ts` — `buildProjectsSummaryQuery()`, cached stats, `recordProgress()`, `transferProject()`.
- `src/projects.controller.ts` — Exposes HTTP routes below.
- `docker-compose.yml` — Postgres 16 + Redis 7 services.

---

## Hoppscotch / API Endpoints (`http://localhost:3022`)

Start server first: `npm run day22:start` (No auth token required on these demo endpoints)

| Method | URL | Headers | JSON Body / Result |
|---|---|---|---|
| `GET` | `http://localhost:3022/projects/summary?tenantId=t-acme` | — | Returns each project with `towerCount`, `latestProgress`, and `assignedPeName`. |
| `GET` | `http://localhost:3022/dashboard/stats?tenantId=t-acme` | — | 1st call: `fromCache: false` (~30ms). 2nd call: `fromCache: true` (0ms). |
| `POST` | `http://localhost:3022/progress` | `Content-Type: application/json` | `{"tenantId":"t-acme","towerId":"tw3","percentage":100}` &rarr; saves entry and invalidates `dashboard:` cache. |
| `POST` | `http://localhost:3022/projects/p1/transfer` | `Content-Type: application/json` | `{"newPeId":"u2"}` &rarr; reassigns Project `p1` and all its towers to `Priya PE` (`u2`) and clears cache. |

---

## Commands
```bash
npm run day22:build
npm run day22:test
npm run day22:start
```
