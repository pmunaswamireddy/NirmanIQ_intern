# Day 20 — Frontend Testing with Vitest & React Testing Library

This module implements user-centric unit and component tests using **Vitest**, **React Testing Library (RTL)**, and **jsdom**, achieving >80% code coverage on components and stores.

---

## Exercises Implemented

1. **`<ProgressBar>` Tests** (`src/__tests__/ProgressBar.test.tsx`)
   - Verifies risk colors (`ON_TRACK`, `AT_RISK`, `CRITICAL`), percentage text, `aria-valuenow`, and `0%` / `100%` clamping.
2. **`<TaskList>` Tests** (`src/__tests__/TaskList.test.tsx`)
   - Verifies empty state, adding tasks, toggling completion, filtering (`ALL`, `ACTIVE`, `COMPLETED`), and deleting tasks using `userEvent`.
3. **`useAuthStore` Tests** (`src/__tests__/auth.store.test.ts`)
   - Verifies Zustand `login` setting `user` / `token` / `isAuthenticated`, `persist` middleware writing to `localStorage`, and `logout` clearing state.
4. **`<CreateProjectForm>` Tests** (`src/__tests__/CreateProjectForm.test.tsx`)
   - Wraps component in `QueryClientProvider`, mocks async mutation with `vi.fn()`, and verifies inline validation errors, pending/disabled loading state, success message, and rejection error alert.

---

## Commands

```bash
# Run all Vitest suites
npm run day20:test

# Run Vitest with V8 coverage report
npm run day20:coverage

# Type-check Day 20
npm run day20:typecheck
```
