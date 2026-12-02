# Day 18 — Charts, Dashboards & Data Visualization

This module builds a responsive, accessible construction analytics dashboard using **Recharts** and **Tailwind CSS**.

---

## Exercises Implemented

### Exercise 1: KPI Stat Cards (`src/components/KpiCards.tsx`)
- Displays **Total Projects**, **Active Towers**, and **Floors Completed**.
- Computes weekly percentage delta (`+16.7%`, `-5%`, `+10.9%`) with directional up/down arrows and accessible `aria-label` descriptions.

### Exercise 2: Project Progress Line Chart (`src/components/ProjectProgressChart.tsx`)
- Uses Recharts `ResponsiveContainer` + `LineChart` with `XAxis` (weeks) and `YAxis` (0–100%).
- Plots two series: **Planned %** (dashed sky-blue line) vs **Actual %** (solid emerald line) with hover tooltips.

### Exercise 3: Tower Comparison Bar Chart (`src/components/TowerComparisonChart.tsx`)
- Horizontal bar chart (`layout="vertical"`) comparing tower completion percentages.
- Color-coded by schedule risk (`ON_TRACK`, `AT_RISK`, `CRITICAL`) with explicit text labels and legend.

### Exercise 4: Composed Dashboard Page (`src/App.tsx`)
- Responsive layout: KPI cards on top, Project Progress trend chart in the middle, and Tower Comparison chart below with a live risk-level filter.

---

## Commands

```bash
# Run automated test suite (8/8 assertions)
npm run day18:test

# Start Vite dev server on port 3018
npm run day18:dev

# Run TypeScript check and production bundle
npm run day18:build
```
