# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Finance and ML students, analysts and quantitatively curious investors who run portfolio experiments: they pick a basket of stocks or ETFs, try different estimation methods, and want to understand why the optimizer chose what it chose. Secondary audience: interviewers, reviewers and research audiences evaluating the project as a piece of quantitative engineering. Both should find it credible: a fintech product designer and a quant/ML researcher.

## Product Purpose

InvestIQ is a quantitative portfolio research platform. It turns price history into a long-only, fully invested allocation using mean-variance optimization, compares how expected returns are estimated (sample mean, EWMA, shrinkage, ML-blended), measures risk (volatility, Sharpe, Sortino, drawdown, VaR, CVaR), builds the efficient frontier, and explains every number with worked formulas using the user's own results. Success: a user can run a real experiment end to end, understand the result, save it, compare it, and export an honest report.

## Positioning

A research instrument, not a stock picker. Its mechanism is transparency: every output is traceable to a formula, the ML model is scored out of sample against a naive baseline and the product says so when the model loses, and in-sample figures are labelled as in-sample. It never promises returns.

## Operating Context

Used on laptops and desktops for analysis sessions, on tablets and phones for reviewing saved results and reports. Demonstrated live in interviews and presentations. Data comes from Yahoo Finance via the backend (first call needs internet; cached afterwards). ML runs take 10 to 30 seconds on first call.

## Capabilities and Constraints

- Backend: FastAPI at `/api/v1` — `GET /health`, `GET /search?q=` (Yahoo Finance tickers, incl. `.NS`/`.BO`), `POST /optimize` (methods `historical`, `ml`; objectives `max_sharpe`, `min_variance`, `target_return`; estimators `sample`, `ewma`, `shrinkage`; `ml_blend` 0–1). Black-Litterman (`bl`) is planned and returns "not available yet".
- Walk-forward out-of-sample evaluation exists in `backend/evaluation/walk_forward.py` (CLI only before this redesign).
- Long-only, fully invested; no transaction costs or turnover modelling yet; no sector data source.
- Risk-free rate default 5% for every market; mixed currencies are not converted.
- Auth (decided 2026-12-17): FastAPI + SQLite, argon2 hashing, server-side sessions in httpOnly cookies, password reset by SMTP when configured, else logged to the backend console.
- Components: shadcn/Radix allowed, restyled to InvestIQ tokens. Motion: GSAP + ScrollTrigger + React Bits; Lenis on the public landing page only. Major 3D must be a professionally made, licensed asset, not a from-scratch scene.

## Brand Commitments

- Name: InvestIQ.
- Plain-language first: every number and control explains itself for a first-time user, with the formula in LaTeX (KaTeX) and the user's actual numbers substituted.
- Honest results: never state an unmeasured benchmark; say plainly when a method does not beat its baseline.

## Evidence on Hand

- Real results come only from the running backend. Phase 3 walk-forward evidence is in `docs/phases/PHASE_3.md`.
- No testimonials, user counts, institutional endorsements, press or performance claims exist; none may be invented.

## Product Principles

1. Show the work: every figure is traceable to its formula and inputs.
2. Label the evidence: in-sample fit, out-of-sample tests, forecasts and hypotheses are always distinguished.
3. Calm instrument, expressive cover: the analytical app stays fast and quiet; expression is reserved for the public pages.
4. Never pretend: unbuilt modules are shown as planned, not finished.

## Accessibility & Inclusion

WCAG AA contrast, keyboard operable, visible focus, reduced-motion respected, profit/loss never communicated by colour alone, charts with text alternatives.
