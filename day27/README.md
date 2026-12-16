# Day 27 — E2E Testing with Playwright

Implements end-to-end browser testing with Playwright, accessibility-first selectors (`getByRole`, `getByLabel`, `getByTestId`), video recording (`video: 'on'`), and the Page Object Model (`DashboardPage`):
- **`playwright.config.ts`**: Configured for local Chrome/Chromium and CI multi-browser (`chromium`, `firefox`, `webkit`).
- **`e2e/pages/DashboardPage.ts`**: Reusable Page Object encapsulating selectors and user flows.
- **`e2e/app.spec.ts` (`@P0`)**: Login flow, Project CRUD (create, edit, confirm delete), and Tower floor progress + SVG chart update.

```bash
npm run day27:test
```
