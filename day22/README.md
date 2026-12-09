# Day 22 — Database Advanced: Relations, Queries, Caching & Performance

Implements advanced TypeORM database patterns, caching, and atomic transactions:
1. **6-Entity Relations Graph** (`src/entities.ts`): `User`, `Project`, `Tower`, `Floor`, `ProgressEntry`, `Comment` with `@OneToMany`, `@ManyToOne`, `@ManyToMany` (`@JoinTable`), and `@Index()`.
2. **Optimized QueryBuilder** (`src/dashboard.service.ts`): `buildProjectsSummaryQuery` aggregates tower counts, latest progress, and assigned PE name in a single SQL query (no N+1).
3. **5-Minute TTL Caching** (`src/cache.service.ts`): Caches dashboard stats and invalidates on write (`recordProgress` / `transferProject`).
4. **Atomic Transfer Transaction** (`POST /projects/:id/transfer`): Uses TypeORM `QueryRunner` (`startTransaction`, `commitTransaction`, `rollbackTransaction`, `release`).

```bash
npm run day22:build
npm run day22:test
npm run day22:start
```
