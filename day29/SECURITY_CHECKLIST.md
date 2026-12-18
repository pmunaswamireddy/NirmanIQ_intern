# Day 29 — 10-Point PR Security Checklist

Check every item before requesting code review:

1. [ ] **Zero Hardcoded Secrets:** No JWT secrets, DB passwords, or API keys committed; read from `process.env` and documented in `.env.example`.
2. [ ] **Strict Input Validation:** Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` active; every endpoint accepts a typed DTO.
3. [ ] **Authentication Guard on Routes:** All non-public endpoints require `JwtAuthGuard`; public endpoints explicitly use `@Public()`.
4. [ ] **Authorization / RBAC Check:** Resource-mutating endpoints enforce `RolesGuard` + `@Roles(...)` and verify tenant/ownership boundaries (prevent Broken Access Control).
5. [ ] **Parameterized Database Queries:** Zero string interpolation (`SELECT ... '${input}'`) in SQL/TypeORM queries; always use `:param` or `$1` bindings.
6. [ ] **XSS Protection & Safe Rendering:** User text is auto-escaped in React (`{val}`), `dangerouslySetInnerHTML` is avoided/sanitized, and server HTML/CSP escapes unsafe characters.
7. [ ] **Security Headers (`helmet` + CSP):** `helmet()` middleware active with restrictive `Content-Security-Policy` (`defaultSrc: 'self'`, `objectSrc: 'none'`, `frameAncestors: 'none'`).
8. [ ] **Strict CORS Policy:** `enableCors` uses explicit allowed origins (`ALLOWED_ORIGIN`), never wildcard `*` in production with credentials.
9. [ ] **Rate Limiting (`ThrottlerGuard`):** Brute-force protection active—strict limits on auth (`5/min`), moderate on uploads (`50/min`), standard on API (`100/min`).
10. [ ] **PII-Safe Logging:** Zero raw `console.log(user)` or sensitive tokens in logs; use `PiiSafeLogger` to mask emails, phones, and names.
