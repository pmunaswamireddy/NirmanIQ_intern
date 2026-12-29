# Day 30 — Adversarial Security & Break-Test Report

Every attack below is actively defended in code and verified by automated Jest/Supertest or Vitest tests.

| # | Attack / Break Attempt | Previous Failure Mode | Day 30 Defense | Automated Proof |
| --- | --- | --- | --- | --- |
| 1 | Paste malformed JSON into `localStorage` (`localStorage.setItem('buildtrack_d30_auth', '{bad')`) | `JSON.parse` threw uncaught error and crashed app boot | `createValidatedStorage` wraps `getItem`/`setItem` in `try/catch`, removes corrupt key, emits recovery toast (`frontend/src/lib/safe-storage.ts`) | `safe-storage.test.ts` |
| 2 | Tamper stored role (`role: "PM"` or `role: "HACKER"` or `role: 123`) in DevTools | Client rendered admin UI or crashed on invalid enum | Zod schema `authStorageSchema` rejects fake/wrong types on rehydrate; `GlobalErrorGuard` calls `GET /auth/me` on mount to overwrite client role with server truth | `safe-storage.test.ts`, `auth.store.test.ts`, `app.e2e-spec.ts` |
| 3 | `localStorage` disabled / `QuotaExceededError` | Uncaught DOMException crashed state persistence | Every storage call wrapped in `try/catch` returning safe fallbacks (`safe-storage.ts`) | `safe-storage.test.ts` |
| 4 | Call `POST /projects` or `DELETE /projects/:id` as `SE` using curl/DevTools `fetch` | Broken access control if only UI hides button | Global `JwtAuthGuard` + hierarchical `RolesGuard` return `403 Forbidden` (`backend/src/common/security.ts`) | `app.e2e-spec.ts` |
| 5 | Send forged JWT or use refresh token as Bearer access token | Auth bypass / token confusion | `JwtAuthGuard` verifies signature, claims, and rejects `payload.type === 'refresh'` with `401` | `app.e2e-spec.ts` |
| 6 | Replay an old refresh token after rotation | Silent session hijack | `AuthService.refresh` tracks single active `jti`; mismatch revokes active session immediately | `security-and-auth.spec.ts` |
| 7 | Mass assignment (`{ name, location, isAdmin: true }`) | Extra fields accepted/saved | `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` returns `400` | `app.e2e-spec.ts` |
| 8 | Send malformed JSON body (`{"bad json`) | Express stack trace leak / `500` crash | `GlobalExceptionFilter` catches `entity.parse.failed` and returns clean `400` JSON with no stack trace | `app.e2e-spec.ts` |
| 9 | Stored/reflected XSS (`<img src=x onerror=alert(1)>`) | Script execution in browser | Backend `escapeHtml()` on write + React text node rendering + Helmet CSP (`default-src 'self'`) | `security-and-auth.spec.ts`, `app.e2e-spec.ts` |
| 10 | SQL injection string in search (`' OR 1=1--`) | Query manipulation | Parameterized SQL schema (`docker/init.sql`) + strict string matching in `ProjectsService.listProjects` | `app.e2e-spec.ts` |
| 11 | Path traversal / bad extension upload (`../../etc/passwd`, `.exe`) | Arbitrary file write / upload | `sanitizeFilename()` + allowlist for MIME & extension + size limits + `Upload-Offset` check | `projects-and-uploads.spec.ts`, `app.e2e-spec.ts` |
| 12 | Brute-force login burst | Credential stuffing | `ThrottlerGuard` (`5/min` on auth endpoints, `50/min` uploads, `100/min` default) returns `429` | `app.e2e-spec.ts` |
| 13 | PII leak in server logs | Emails, phones, tokens written to stdout | `PiiSafeLogger` masks emails, phones, Bearer tokens, passwords, and labeled names | `security-and-auth.spec.ts` |
| 14 | Non-JSON `502` HTML error or offline network | `res.json()` throws SyntaxError and crashes UI | `safeParseJson` inside `api-client.ts` + Sonner error toasts + `ErrorBoundary` + global listeners | `api-client.test.ts` |
| 15 | `PM` or `SE` calls `/admin/*` endpoints directly | Privilege escalation to Super Admin | `@Roles('SA')` on `AdminController` returns `403 Forbidden` | `admin-and-collab.spec.ts` |
| 16 | Suspended user reuses existing valid 1-hour JWT | Continued access until token expiry | `JwtAuthGuard` checks live `store.users` `active` flag on every request → immediate `403` | `admin-and-collab.spec.ts` |
| 17 | `SA` tries to demote or suspend own / last active `SA` | Platform lockout | `AdminService` blocks self-demotion, self-suspension, and last-SA removal with `400` | `admin-and-collab.spec.ts` |
| 18 | SSE ticket reused as REST Bearer access token | Long-lived token leaked in URL or token confusion | Short-lived `2m` `type: 'sse'` ticket rejected by `JwtAuthGuard` (`401`) on REST routes | `admin-and-collab.spec.ts` |
| 19 | Excel CSV formula injection (`=CMD(...)`, `+1+1`) | Spreadsheet macro execution on export | `escapeCsvCell()` prefixes leading `= + - @ \t` with `'` on project & audit CSV downloads | `admin-and-collab.spec.ts` |
| 20 | Write request during Maintenance Mode by `PM`/`SE` | Conflicting edits during upgrade window | `store.assertWritable(actor)` blocks non-`SA` mutations with `503 Service Unavailable` | `admin-and-collab.spec.ts` |
| 21 | Repeated wrong-password brute force | Account guessing | Configurable `lockoutThreshold` (`5` default) locks account for 15 min (`423 Locked`), unlockable by `SA` | `auth.module.ts` |
