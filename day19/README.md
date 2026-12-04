# Day 19 — Error Handling, Loading States & UX Polish

This module implements resilient frontend UX patterns: React Error Boundaries, layout-matched skeleton loaders, illustrated empty states, `sonner` toast notifications, and keyboard shortcuts.

---

## Exercises Implemented

### Exercise 1: Page & Component Error Boundaries (`src/components/ErrorBoundary.tsx`)
- Wraps the root app in `main.tsx` (`scope="page"`) and wraps individual sections in `App.tsx` (`scope="component"`).
- Catches render errors with `getDerivedStateFromError` and `componentDidCatch`, offering a **Try Again** recovery button without crashing sibling sections.

### Exercise 2: Layout-Matched Skeletons (`src/components/Skeletons.tsx`)
- Replaces generic spinners with `ProjectListSkeleton`, `TowerGridSkeleton`, and `ActivityLogSkeleton` matching the exact grid/list geometry of loaded content.

### Exercise 3: Empty States (`src/components/EmptyStates.tsx`)
- Zero-data views for Project List, Tower Grid, and Activity Log, each with an SVG illustration, helper copy, and a primary CTA button.

### Exercise 4: Keyboard Shortcuts (`src/hooks/use-keyboard-shortcuts.ts`)
- `Ctrl+K` / `Cmd+K`: Focuses the project search bar.
- `N`: Opens the **Create New Project** modal (safely ignored while typing inside `INPUT`, `TEXTAREA`, `SELECT`, or `contentEditable`).
- `Escape`: Closes open dialogs.

### Exercise 5: Accessibility & Notifications
- Semantic landmarks, `role="alert"`, `role="dialog"` + `aria-modal="true"`, `aria-busy`, `sr-only` labels, and `sonner` toasts for async status vs inline field validation.

---

## Commands

```bash
# Run automated test suite (4/4 assertions)
npm run day19:test

# Start Vite dev server on port 3019
npm run day19:dev

# Run TypeScript check and production bundle
npm run day19:build
```
