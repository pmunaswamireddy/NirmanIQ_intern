# Day 29 — Codebase Security Audit Findings & Remediation

## Scope
Audited training deliverables (`day15/`, `day21/`, `day24/`, `day25/`, `day26/`) against OWASP Top 10 & NestJS security best practices.

---

## Findings & Fixes

| # | Area | Finding Observed | Risk | Remediation Pattern |
|---|---|---|---|---|
| 1 | **Hardcoded Fallback Secrets** | `day15/src/auth/auth.module.ts`, `day24/src/app.module.ts`, `day26/backend/src/app.module.ts` used literal fallback strings (`'day15-dev-secret'`, `'day24-test-secret'`, `'day26-integration-secret'`). | High (JWT forgery if `JWT_SECRET` omitted in prod) | Require `JWT_SECRET` via `@nestjs/config` + Joi schema (`day21/src/config.validation.ts`); provide `.env.example` and keep `.env` in `.gitignore`. |
| 2 | **Permissive CORS** | `day15/src/main.ts` used `origin: '*'` with `credentials: true`. | Medium (Cross-origin credential exposure) | Restrict `origin` to explicit allowlist (`process.env.ALLOWED_ORIGIN`, implemented in `day29/src/main.ts`). |
| 3 | **Mass Assignment** | `day15` & `day26` enabled `whitelist: true` without `forbidNonWhitelisted: true`. | Low-Medium | Enable `forbidNonWhitelisted: true` globally (`day29/src/main.ts`) so unexpected payload properties immediately fail with `400`. |
| 4 | **Raw `console.log` in APIs** | Bootstrap/service logs in `day15`/`day26` used raw `console.log`. | Medium (PII leakage risk) | Route all logs through `PiiSafeLogger` (`day21/src/pii-safe-logger.ts`). |
| 5 | **SQL Injection** | `day15` & `day22` used TypeORM parameterized bindings (`:status`, `:q`, `$1`), verified safe (`0` raw string-concatenated queries). | Pass | Maintain parameterized queries via TypeORM QueryBuilder / `$1` bindings (`day29/src/security.controller.ts`). |
| 6 | **Missing Rate Limiting & Security Headers** | Prior modules lacked `ThrottlerGuard` and `helmet` CSP headers. | High (Brute-force login & XSS) | Implemented `helmet` + CSP + `ThrottlerGuard` (`auth: 5/min`, `api: 100/min`, `uploads: 50/min`) in `day29/`. |
