# Day 26 — Connecting Frontend to Backend

Connects the React/Next-style frontend to the NestJS backend end-to-end:
- **`ApiClient`** (`frontend/src/lib/api-client.ts`): Native `fetch` client auto-attaching JWT from Zustand, retrying via `/auth/refresh` on `401`, and showing Sonner error toasts on `500`.
- **Typed React Query Hooks** (`frontend/src/hooks/use-projects.ts`): `useDashboardStats`, `useProjects`, `useProject`, `useCreateProject`, `useUpdateProject` with automatic cache invalidation.
- **CORS & Auth Flow** (`backend/src/app.module.ts`, `frontend/src/stores/auth.store.ts`).

```bash
npm run day26:build
npm run day26:test
npm run day26:backend    # Terminal 1 (:3026)
npm run day26:frontend   # Terminal 2 (:3027)
```
