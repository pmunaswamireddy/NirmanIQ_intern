# Day 21 — Advanced NestJS Patterns

Implements enterprise NestJS request lifecycle, logging, RBAC, events, and env validation:
1. **`PiiSafeLogger`** (`src/pii-safe-logger.ts`): Masks emails (`a****@domain.com`), phones (`****1234`), and labeled names (`A**** D****`).
2. **Interceptors** (`src/interceptors.ts`): `CorrelationIdInterceptor` (`X-Correlation-Id`), `TenantContextInterceptor`, and `ResponseEnvelopeInterceptor` (`{ data, meta }`).
3. **Hierarchical RBAC & Decorators** (`src/auth-rbac.ts`): `SA > TA > PD > CXO > PM > PE > SE` via `RolesGuard`, `@Roles()`, `@Public()`, `@CurrentUser()`, `@CurrentTenant()`.
4. **Event Emitter** (`src/progress.module.ts`): `ProgressService` emits `'progress.created'`; `NotificationListener` handles `@OnEvent('progress.created')`.
5. **Config + Joi** (`src/config.validation.ts`, `.env.example`): Validates `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`.

---

## Folder & Files
- `src/main.ts` — Boots NestJS on port `3021` and registers global interceptors.
- `src/app.module.ts` — Loads `.env` with Joi validation and `EventEmitterModule`.
- `src/pii-safe-logger.ts` — `PiiSafeLogger` & `maskPii()`.
- `src/interceptors.ts` — `CorrelationIdInterceptor`, `TenantContextInterceptor`, `ResponseEnvelopeInterceptor`.
- `src/auth-rbac.ts` — `@Roles()`, `@Public()`, `@CurrentUser()`, `@CurrentTenant()`, `RolesGuard`.
- `src/progress.module.ts` — `ProgressController`, `ProgressService`, `NotificationListener`.
- `src/config.validation.ts` — Joi schema (`NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`).

---

## Hoppscotch / API Endpoints (`http://localhost:3021`)

Start server first: `npm run day21:start`

| Method | URL | Headers | Body / Notes |
|---|---|---|---|
| `GET` | `http://localhost:3021/progress/health` | *(Optional)* `x-tenant-id: tenant-west` | Public (`@Public()`). Returns `{ data: { status: "ok" }, meta: { timestamp, correlationId } }` + `X-Correlation-Id` header. |
| `POST` | `http://localhost:3021/progress` | `Content-Type: application/json` | Body: `{"towerName":"Tower A","floorNumber":4,"percentage":85}`. *(Guarded by `RolesGuard`; without auth middleware attaching `req.user`, HTTP calls return `403`, tested via `npm run day21:test`.)* |
| `GET` | `http://localhost:3021/progress/admin-summary` | — | Requires `PM+` role (`RolesGuard`, tested in `test-day21.cjs`). |

---

## Commands
```bash
cp .env.example .env   # Copy local environment variables if not present
npm run day21:build
npm run day21:test
npm run day21:start
```
