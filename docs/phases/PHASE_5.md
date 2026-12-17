# Phase 5 — Product redesign, charts, accounts

Completed 2026-12-17. InvestIQ moved from a single optimizer screen to a full product: a public site, accounts, a research workspace, out-of-sample backtesting and research reports. Design research and direction: `docs/DESIGN_DIRECTION.md`. Design system: `docs/DESIGN.md`.

## Decisions made with the project owner

| Topic | Decision |
|---|---|
| Visual world | Security Engraving: guilloche seals computed from weights, certificate paper, intaglio green, bronze serials. A design language, not imagery of money |
| Auth | FastAPI + SQLite, argon2id, server-side sessions in httpOnly cookies, CSRF header, reset by SMTP or backend log |
| Components | shadcn/ui on Radix allowed (restyled); RULES.md updated |
| Motion | GSAP + ScrollTrigger; Lenis on public pages only |
| 3D hero | "Metallic material study" from the Spline Community (CC0), chosen by the owner from in-context mockups and exported to a public Spline viewer. It is the full background of the landing hero from 768 px up, behind a light paper wash for legibility, drifting and tilting toward the cursor (GSAP-eased parallax driven by the page; the iframe never takes pointer or scroll input), with the engraved certificate on the right. Phones, reduced motion, Save-Data and no-WebGL show plain paper |

## Backend additions

| File | Purpose |
|---|---|
| `backend/db/` | SQLAlchemy engine and models: users, auth sessions, reset tokens, analyses, run history |
| `backend/auth/` | argon2id hashing, session and CSRF dependencies, login limiter, mailer, account routes |
| `backend/analyses/routes.py` | Saved analyses (CRUD) and run history, scoped to the owner |
| `backend/risk/analytics.py` | Correlation, covariance, Euler risk contributions, growth, drawdown, rolling volatility, return histogram (in sample) |
| `backend/evaluation/backtest.py` | Chart-ready walk-forward payload: stitched series, per-period returns, turnover |
| `backend/api/routes.py` | `POST /backtest`; optimize and backtest runs recorded for signed-in users |
| `backend/data/fetcher.py` | Fix: concurrent identical requests used to write the parquet cache at the same time and leave a corrupt file that broke every later request. Now one download per basket, atomic writes, unreadable cache refetched |

Tests: 124 passing (`test_auth.py`, `test_analytics_backtest.py`, two new fetcher tests among them).

## Frontend

Public: landing page (live optimization result from the API, guilloche certificate hero), methodology, sign in, sign up, forgot and reset password. App: Overview, Optimize, Strategy Lab, Risk Analytics, Backtesting, Reports, Saved, Settings, with a collapsible sidebar, mobile drawer and Ctrl/Cmd K command menu. Light and dark themes. Reports print to PDF and export CSV and JSON.

## Honesty rules built into the interface

- Every chart and finding is labelled in sample, out of sample, forecast or caveat.
- Findings are generated from the numbers (`lib/findings.ts`); a strategy that loses to equal weight or to its base estimator is named.
- Black-Litterman appears only as planned, never as a selectable option.
- The landing page's recorded evidence table quotes `PHASE_3.md` with its limits.

## Verification

Done in a browser against the running backend: sign-up (client and server validation), protected routes, asset search (including NSE listings), Historical and ML optimization, failed-request and loading states, save, report, backtest, saved list and reopen, risk analytics, command menu, mobile drawer, dark theme. No horizontal scrolling at a true 390 px device width on every public and signed-in page (checked with DevTools device emulation). Impeccable's design detector run on public pages; its findings were fixed.

Not verified: reduced-motion behaviour in a real browser setting (implemented in CSS, GSAP `matchMedia`, Lenis and the seal animation, but the test browser could not emulate it), a full keyboard-only pass, the password-reset e-mail in the browser (covered by backend tests), and screen-reader output.

## Known limitations

- The active result lives in memory: a full page reload clears it until a saved analysis is reopened.
- The hero scene takes 10 to 18 seconds to render and fades in only after that; it carries the "Built with Spline" badge required on Spline's free plan (a paid plan removes it). It is an iframe served by my.spline.design, so if Spline's hosting is down the hero simply shows plain paper.
- The login limiter is per process; use a shared store when running several workers.
