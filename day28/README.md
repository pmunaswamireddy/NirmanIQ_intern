# Day 28 — Monorepo, API Documentation & Code Quality

Mini Turborepo/npm-workspaces monorepo demonstrating shared types, Swagger docs, and code-quality tooling:
- **`packages/types/` (`@training/types`)**: Shared TypeScript contracts (`ProjectDto`, `ProjectStatus`, `CreateProjectInput`, `PaginatedResponse`).
- **`apps/api/`**: NestJS API importing `@training/types` with full `@nestjs/swagger` OpenAPI docs at `/api/docs`.
- **`apps/web/`**: Frontend consumer importing `@training/types` (`npm run typecheck` checks type compatibility across both apps).
- **Tooling**: `turbo.json`, `.husky/pre-commit`, `.husky/pre-push`, `lint-staged`, and [CODE_REVIEW_CHECKLIST.md](CODE_REVIEW_CHECKLIST.md).

```bash
npm run day28:build
npm run day28:test
npm run day28:api    # Browse Swagger UI at http://localhost:3029/api/docs
```
