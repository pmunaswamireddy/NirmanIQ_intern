# Day 15 — Checkpoint Assessment #1: Tower Progress Tracker (Compact Edition)

A clean, beginner-friendly full-stack app implementing **only** what is asked in Checkpoint Assessment #1.

*(Note: A git restore tag `backup/day15-before-remodel` was created before remodeling.)*

---

## Folder Structure (17 Source Files Total)

### Backend (`day15/src/` — 8 files)
- `entities.ts`: TypeORM entities (`UserEntity`, `ProjectEntity`, `TowerEntity`, `FloorEntity`).
- `data-source.ts`: PostgreSQL 16 connection (`nirmaniq_training` DB).
- `auth/auth.guard.ts`: `Role` enum (`PM`, `SE`), `@Roles()`, `JwtAuthGuard`, and `RolesGuard` (`403 Forbidden`).
- `auth/auth.module.ts`: `JwtStrategy`, `AuthService` (`POST /auth/login` + seeds `pm@example.com` and `se@example.com`).
- `projects/projects.module.ts`: DTOs + CRUD (`GET`, `POST`, `PUT`, `DELETE`) with search & status filter.
- `towers/towers.module.ts`: DTOs + Tower CRUD + `PATCH /floors/:id/progress` (recalculates Tower risk & Project `%`).
- `app.module.ts` & `main.ts`: App wiring + global `ValidationPipe({ whitelist: true, transform: true })`.

### Frontend (`day15/frontend/src/` — 9 files)
- `lib/api.ts`: `fetch` helpers + `localStorage` JWT storage.
- `components/ui.tsx`: Compact shadcn-style `Card`, `Button`, `Input`, `Badge`, `Progress`, `TopBar`.
- `app/login/page.tsx`: Login page with 1-click PM / SE demo fill.
- `app/projects/page.tsx`: Project list with search, status filter, and PM-only create/delete.
- `app/projects/[id]/page.tsx`: Project detail showing towers in a responsive grid + PM-only Add Tower.
- `app/projects/[id]/towers/[towerId]/page.tsx`: Floor-by-floor progress + SE "Update Progress" form.

---

## Commands

```bash
# Build backend + frontend
npm run day15:build

# Start NestJS backend (port 3015)
npm run day15:backend

# Start Next.js frontend (port 3050)
npm run day15:frontend

# Run integration tests (requires backend running on :3015)
npm run day15:test
```
