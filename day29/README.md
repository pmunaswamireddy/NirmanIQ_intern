# Day 29 — Security Fundamentals

Hardens a NestJS API against OWASP Top 10 vulnerabilities:
1. **Security Audit** ([SECURITY_AUDIT.md](SECURITY_AUDIT.md)): Real audit findings and fixes across earlier training days.
2. **Rate Limiting (`ThrottlerGuard`)** ([src/security.controller.ts](src/security.controller.ts)): Configured per endpoint group (`auth`: `5/min`, `api`: `100/min`, `uploads`: `50/min`).
3. **Helmet + CSP + CORS + Strict Validation** ([src/main.ts](src/main.ts)): Sets Content-Security-Policy (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`), explicit CORS allowlist, and `forbidNonWhitelisted: true`.
4. **10-Point PR Security Checklist** ([SECURITY_CHECKLIST.md](SECURITY_CHECKLIST.md)).

```bash
npm run day29:build
npm run day29:test
npm run day29:start
```
