# Day 24 — Testing Backend with Jest (`@nestjs/testing` & `supertest`)

Implements unit and integration testing for NestJS services, guards, and HTTP endpoints:
1. **`ProjectService` Unit Tests** (`test/project.service.spec.ts`): Mocks `PROJECT_REPO` with `jest.fn()` and verifies `create`, `findAll`, `findOne` (`NotFoundException`), `update`, and `delete`.
2. **`AuthService` Unit Tests** (`test/auth.service.spec.ts`): Tests `register` (`bcrypt` hash + conflict), `login` (wrong password/unknown user/success), and `refreshToken` (valid rotation, expired token, reuse detection).
3. **`ProjectController` Integration Tests** (`test/project.controller.e2e-spec.ts`): Uses `supertest` to verify full HTTP lifecycle (`200`, `201`, `400` DTO validation, `401` missing JWT, `403` RBAC denial, `404` not found).
4. **Test Helper** (`test/helpers.ts`): `createTestUser(jwtService, role)` generates test users and signed JWTs cleanly.

```bash
npm run day24:test
npm run day24:coverage
```
