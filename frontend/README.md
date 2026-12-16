# Frontend

React 19 + TypeScript + Vite + Tailwind CSS 3 + Zustand. The UI for the Portfolio Optimization Engine: a configuration sidebar and a results area that shows the portfolio, its risk metrics, the ML forecast report card and a step-by-step explanation of every number (formulas rendered with KaTeX).

## Run

```bash
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:8000/api/v1
npm run dev               # http://localhost:5173
```

The backend must be running on the URL in `VITE_API_URL` (see the root `README.md`).

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run type-check` | TypeScript strict check, zero errors required |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run build` | Type-check then production build |

## Structure

```
src/
  components/
    AppShell/, TopBar/
    ConfigPanel/      asset search, strategy, objective, model blend
    MetricsRow/       the six headline risk metrics
    ResultsArea/      MLPanel, ExplainPanel, MLExplainSteps, explain/
    common/           InfoTip (help popovers), Tex (KaTeX renderer)
  hooks/              useOptimize, useTickerSearch
  store/              usePortfolioStore (Zustand)
  services/           apiService (the only place that calls the backend)
  types/              API contract as TypeScript types
  utils/              format (percent, date, number), ml (clue names, verdict rule)
  styles/             global.css and design tokens
```

## Conventions

The rules in `docs/RULES.md` apply: no `any`, no inline styles (Tailwind only), no hardcoded API URLs, one default export per component, JSDoc on every prop, and `font-mono` on all numeric values. Visual tokens are in `docs/DESIGN.md` and `tailwind.config.js`.

The types in `src/types/index.ts` mirror the backend contract in `docs/ARCHITECTURE.md` section 8; change them together with the backend models and that section.
