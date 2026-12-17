# Frontend

React 19, TypeScript (strict), Vite, Tailwind CSS 3 with CSS-variable design tokens, React Router 7, Zustand, shadcn/ui primitives on Radix, Recharts, KaTeX, GSAP and Lenis. The visual system ("Security Engraving") is documented in `../docs/DESIGN.md`; the research behind it in `../docs/DESIGN_DIRECTION.md`.

## Run

```bash
npm install
cp .env.example .env      # VITE_API_URL=/api/v1
npm run dev               # http://localhost:5173
```

The backend must be running (see the root `README.md`). Vite proxies `/api` to `INVESTIQ_API_ORIGIN` (default `http://127.0.0.1:8000`), so the session cookie is first-party.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run type-check` | TypeScript check |
| `npm run lint` | ESLint, zero warnings allowed |
| `npm run build` | Type-check then production build (lazy routes, split chunks for charts, KaTeX, motion, Radix) |

## Structure

```
src/
  app/          AppLayout (collapsible sidebar, mobile drawer, top bar), CommandMenu (Ctrl/Cmd K), route guards, error boundary
  auth/         AuthProvider: user from GET /auth/me, CSRF token kept in memory, session in an httpOnly cookie
  theme/        Light (certificate paper) and dark (night proof) themes
  pages/        public/ (Landing, Methodology, NotFound), auth/, app/
  components/
    brand/      Seal (guilloche rosette generated from weights), Wordmark, Serial, Microprint
    charts/     FrontierChart, AllocationBars, CorrelationHeatmap, TimeSeriesChart, ReturnHistogram, RiskContributionBars
    results/    MetricsSummary, AllocationPanel, FrontierPanel, RiskPanel, FindingsList, SaveAnalysisDialog, ...
    ResultsArea/ MLPanel, ExplainPanel, MLExplainSteps: worked LaTeX explanations
    ui/         shadcn-derived primitives restyled to tokens
  hooks/        useOptimize, useBacktest, useAnalyses, useTickerSearch, useLenis (public pages only)
  store/        usePortfolioStore, useBacktestStore
  services/     apiService: the only place that calls the backend
  lib/          guilloche, findings (plain-language findings derived from results), exporters (CSV/JSON)
  types/        API contract types, mirrored in ../docs/ARCHITECTURE.md section 8
```

## Conventions

`../docs/RULES.md` applies. Every chart states whether its data is in sample, out of sample or a forecast. Profit and loss always carry a sign and an arrow, never colour alone. Motion respects `prefers-reduced-motion`.
