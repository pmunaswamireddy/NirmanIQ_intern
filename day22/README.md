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

## Commands
```bash
npm run day22:build
npm run day22:test
npm run day22:start
```

---

## Testing Day 22 APIs with Hoppscotch

* **API Base URL**: `http://localhost:3022`

### 1. Project Summaries (Single-Pass Aggregation, No N+1)
* **Method**: `GET`
* **URL**: `http://localhost:3022/projects/summary?tenantId=t-acme`
* **Expected (`200 OK`)**: Lists `Skyline Heights` (`towerCount: 2`, `assignedPeName: "Alex Dev"`) and `Metro Plaza` (`towerCount: 1`, `assignedPeName: "Priya PE"`).

### 2. Dashboard Stats — Cache Miss vs Cache Hit Speedup
* **Method**: `GET`
* **URL**: `http://localhost:3022/dashboard/stats?tenantId=t-acme`
* **1st Call (`200 OK`)**: `"fromCache": false`, `"elapsedMs": ~25-40`.
* **2nd Call (Send again right away)**: `"fromCache": true`, `"elapsedMs": 0` (served from 5-min TTL cache).

### 3. Record Progress & Verify Automatic Cache Invalidation
* **Method**: `POST`
* **URL**: `http://localhost:3022/progress`
* **Headers**: `Content-Type: application/json`
* **Body**:
  ```json
  { "tenantId": "t-acme", "towerId": "tw3", "percentage": 100 }
  ```
* **Expected (`201 Created`)**: Saves entry and invalidates `dashboard:t-acme`.
* **Follow-up**: Re-run `GET /dashboard/stats?tenantId=t-acme` &rarr; `"fromCache": false` and `"completionPct"` increases!

### 4. Atomic Project & Towers Transfer (`POST /projects/:id/transfer`)
* **Method**: `POST`
* **URL**: `http://localhost:3022/projects/p1/transfer`
* **Headers**: `Content-Type: application/json`
* **Body**:
  ```json
  { "newPeId": "u2" }
  ```
* **Expected (`201 Created`)**: Returns `{ "success": true, "projectId": "p1", "newPeId": "u2", "reassignedTowers": 2 }`.
* **Follow-up**: Re-run `GET /projects/summary?tenantId=t-acme` &rarr; `Skyline Heights` now shows `"assignedPeName": "Priya PE"`.

### 5. Error Cases to Test (`404 Not Found`)
* `POST http://localhost:3022/progress` with `{ "towerId": "invalid-id", "percentage": 50 }` &rarr; `404 Tower not found`.
* `POST http://localhost:3022/projects/p1/transfer` with `{ "newPeId": "unknown-pe" }` &rarr; `404 Project or target PE not found`.
