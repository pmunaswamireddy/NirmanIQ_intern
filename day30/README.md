# Day 30 — BuildTrack Construction Progress Platform (v2)

Production-hardened full-stack Construction Progress Platform built with **NestJS**, **Next.js App Router (`16.5.0`)**, **PostgreSQL**, **Redis**, **MinIO**, **Docker Compose**, **Recharts**, **React Query**, **React Hook Form + Zod**, **Zustand**, **Sonner**, **Swagger**, **Server-Sent Events (SSE)**, **Jest/Supertest**, and **Vitest/RTL**.

## What's Inside (Modern Production Features)
- **Super Admin Control Center (`/admin`)**: User provisioning (any role `SA` → `SE`), live role promotion/demotion (blocks self-demotion & protects last active `SA`), instant account suspend/activate (kills active JWT immediately), admin password reset, unlock brute-force-locked accounts, force sign-out / active session viewer, feature flags (**Maintenance Mode** banner, **Self-Registration** toggle, **Max Upload MB**, **Lockout Threshold**, **Critical Risk Threshold**), runtime telemetry (Node version, uptime, heap/RSS memory, live SSE subscribers), and formula-safe **Audit CSV export**.
- **Real-Time Live Updates (SSE)**: Short-lived ticket auth (`POST /events/ticket` → `GET /events/stream?ticket=...`), live indicator dot in Navbar, auto-refreshing React Query caches, live Notification Center bell popover, and instant Maintenance Mode banners across tabs.
- **Site Issues / Snag Tracker (`/issues`)**: Report, filter by status/severity, assign, update (`OPEN` → `IN_PROGRESS` → `RESOLVED`), and delete (`PM`+) construction defects. Reflected in Dashboard KPIs (`Open Snags` + critical count).
- **Tower Discussion & Inspection Notes**: XSS-escaped floor-linked comments on every tower detail page with live SSE sync.
- **Global Command Palette (`Ctrl+K` / `Cmd+K`)**: Keyboard-friendly jump to any page, project (live API search), theme toggle, or Super Admin control.
- **Account & Security Self-Service (`/profile`)**: Change own password (re-hashes with `bcryptjs` and rotates refresh session) + live hierarchical RBAC matrix.
- **Data Export & UX Polish**: Formula-safe **Projects CSV** & **Audit CSV** exports, **Dark / Light Theme** toggle persisted safely via Zod-validated Zustand storage, responsive mobile hamburger menu, `ErrorBoundary`, and `GlobalErrorGuard`.

## Quick Start

### Option A: Local Dev (No Docker Required)
Backend runs cleanly with its seeded in-memory store while still probing Postgres/Redis/MinIO TCP ports in `GET /health`.

```powershell
# From repo root
npm.cmd run day30:backend
npm.cmd run day30:frontend
```

- Frontend: `http://localhost:3030`
- Backend API: `http://localhost:3031`
- Swagger UI: `http://localhost:3031/api/docs`
- Health check: `http://localhost:3031/health`

### Option B: Full Stack with Docker Compose
```powershell
cd day30
copy .env.example .env   # Fill strong random values
docker compose up --build
```

## Demo Credentials
All demo accounts use password `Password123!` (hashed independently with salted `bcryptjs` cost `10`):

| Role | Name | Email | Permissions |
| --- | --- | --- | --- |
| Super Admin (`SA`) | Jordan SA | `sa@example.com` | Full platform & user control (`/admin`), maintenance bypass, audit export |
| Project Manager (`PM`) | Alex PM | `pm@example.com` | Create/edit/delete projects, towers & issues; update floors; upload evidence |
| Site Engineer (`SE`) | Priya SE | `se@example.com` | View dashboard/projects, update floors, upload evidence, log snags & comments |
| Project Engineer (`PE`) | Sam PE | `pe@example.com` | Same as `SE` plus elevated rank above `SE` |

## Running Tests & Builds
```powershell
npm.cmd run day30:build
npm.cmd run day30:test
npm.cmd run day30:cov:backend
npm.cmd run day30:cov:frontend
```

## Security & Break-Test Report
See [SECURITY_BREAK_TEST_REPORT.md](./SECURITY_BREAK_TEST_REPORT.md).
