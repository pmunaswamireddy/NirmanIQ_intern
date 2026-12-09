# Day 21 — Advanced NestJS Patterns

Implements enterprise NestJS request lifecycle, logging, RBAC, events, and env validation:
1. **`PiiSafeLogger`** (`src/pii-safe-logger.ts`): Masks emails (`a****@domain.com`), phones (`****1234`), and labeled names (`A**** D****`).
2. **Interceptors** (`src/interceptors.ts`): `CorrelationIdInterceptor` (`X-Correlation-Id`), `TenantContextInterceptor`, and `ResponseEnvelopeInterceptor` (`{ data, meta }`).
3. **Hierarchical RBAC & Decorators** (`src/auth-rbac.ts`): `SA > TA > PD > CXO > PM > PE > SE` via `RolesGuard`, `@Roles()`, `@Public()`, `@CurrentUser()`, `@CurrentTenant()`.
4. **Event Emitter** (`src/progress.module.ts`): `ProgressService` emits `'progress.created'`; `NotificationListener` handles `@OnEvent('progress.created')`.
5. **Config + Joi** (`src/config.validation.ts`, `.env.example`): Validates `NODE_ENV`, `PORT`, `DATABASE_URL`, `JWT_SECRET`.

```bash
cp .env.example .env   # Copy local environment variables if not present
npm run day21:build
npm run day21:test
npm run day21:start
```
