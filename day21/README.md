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

## Commands
```bash
cp .env.example .env   # Copy local environment variables if not present
npm run day21:build
npm run day21:test
npm run day21:start
```

---

## Testing Day 21 APIs with Hoppscotch

* **API Base URL**: `http://localhost:3021`

### 1. Public Health Check (Interceptors + Envelope + Correlation ID)
* **Method**: `GET`
* **URL**: `http://localhost:3021/progress/health`
* **Headers** *(optional)*: `x-correlation-id: my-trace-123`
* **Expected (`200 OK`)**:
  Response wrapped in `{ "data": { "status": "ok" }, "meta": { "timestamp": "...", "correlationId": "..." } }` plus `X-Correlation-Id` response header.

### 2. Record Progress as SE (Events + `PiiSafeLogger` Masking + `@CurrentTenant`)
* **Method**: `POST`
* **URL**: `http://localhost:3021/progress`
* **Headers**:
  - `Content-Type: application/json`
  - `x-role: SE`
  - `x-user-email: intern@example.com`
  - `x-tenant-id: tenant-west`
* **Body**:
  ```json
  { "towerName": "Tower A", "floorNumber": 4, "percentage": 85 }
  ```
* **Expected (`201 Created`)**:
  Returns `{ data: { id, towerName, floorNumber, percentage, tenantId: "tenant-west" }, meta: ... }`.
  Terminal logs show masked email (`i****@example.com`) and `NotificationListener` output: `"PE notified about new progress on Tower A, Floor 4 (85%)"`.

### 3. Hierarchical RolesGuard — Denied Case (`403 Forbidden`)
* **Method**: `GET`
* **URL**: `http://localhost:3021/progress/admin-summary`
* **Headers**: `x-role: SE` *(or send with no `x-role` header)*
* **Expected (`403 Forbidden`)**: `"Role 'SE' requires at least 'PM'"`.

### 4. Hierarchical RolesGuard — Allowed via Higher Role (`200 OK`)
* **Method**: `GET`
* **URL**: `http://localhost:3021/progress/admin-summary`
* **Headers**:
  - `x-role: PD` *(try `PM`, `CXO`, `PD`, `TA`, or `SA` — all >= PM rank pass!)*
  - `x-tenant-id: tenant-acme`
* **Expected (`200 OK`)**: Returns `{ data: { viewerRole: "PD", tenantId: "tenant-acme", message: "Accessible to PM and above..." }, meta: ... }`.
