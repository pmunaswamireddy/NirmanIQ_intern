# Day 24 — Testing Backend with Jest (`@nestjs/testing` & `supertest`)

Implements unit and integration testing for NestJS services, guards, and HTTP endpoints:
1. **`ProjectService` Unit Tests** (`test/project.service.spec.ts`): Mocks `PROJECT_REPO` with `jest.fn()` and verifies `create`, `findAll`, `findOne` (`NotFoundException`), `update`, and `delete`.
2. **`AuthService` Unit Tests** (`test/auth.service.spec.ts`): Tests `register` (`bcrypt` hash + conflict), `login` (unknown email, wrong password, success), and `refreshToken` (valid rotation, expired token, reuse detection).
3. **`ProjectController` Integration Tests** (`test/project.controller.e2e-spec.ts`): Uses `supertest` to verify full HTTP lifecycle (`200`, `201`, `400` DTO validation, `401` missing JWT, `403` RBAC denial, `404` not found).
4. **Test Helper** (`test/helpers.ts`): `createTestUser(jwtService, role)` generates test users and signed JWTs cleanly.

---

## Folder & Files
- `src/app.module.ts` — Wires `JwtModule`, `AuthService`, `ProjectService`, `ProjectController`, Guards.
- `src/auth.service.ts` — `register()`, `login()`, `refreshToken()` with reuse detection.
- `src/project.service.ts` — CRUD service + `CreateProjectDto` / `UpdateProjectDto`.
- `src/project.controller.ts` — Routes tested via Supertest (no standalone HTTP server `main.ts` — runs in Jest).
- `test/helpers.ts`, `test/*.spec.ts`, `test/*.e2e-spec.ts` — Jest unit + integration suites.

---

## Tested `ProjectController` Routes (Executed Automatically via `supertest`)
*(In Day 24 these run inside Jest without manually starting a server; every route requires `Authorization: Bearer <token>`.)*

| Method | Route | Role / Auth | Status Codes Tested |
|---|---|---|---|
| `GET` | `/projects` | Any valid JWT (`PM` or `SE`) | `200`, `401` (no JWT) |
| `GET` | `/projects/:id` | Any valid JWT | `200`, `404` (missing) |
| `POST` | `/projects` | `PM` only (`{"name":"Skyline Heights","location":"Pune"}`) | `201`, `400` (short name), `403` (`SE`) |
| `PUT` | `/projects/:id` | `PM` only (`{"name":"Skyline Phase 2"}`) | `200`, `403` (`SE`), `404` |
| `DELETE` | `/projects/:id` | `PM` only | `200`, `403` (`SE`), `404` |

---

## Commands
```bash
npm run day24:test
npm run day24:coverage
```
