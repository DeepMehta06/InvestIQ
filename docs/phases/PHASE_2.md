# Phase 2 - Core Optimization

Replaces the Phase 1 stub with the real `historical` pipeline. At the time, ML and Black-Litterman requests returned an explicit "not available yet" error. ML was added in Phase 3 (`PHASE_3.md`); Black-Litterman is still pending (Phase 4).

## What was built

| Module | Responsibility |
|---|---|
| `backend/optimization/estimators.py` | Annualised covariance (Ledoit-Wolf) and expected returns via `sample`, `ewma` or `shrinkage` |
| `backend/optimization/markowitz.py` | Min variance, target return and max Sharpe (cvxpy, long-only, fully invested) |
| `backend/optimization/frontier.py` | 500-point efficient frontier from the min-variance return to the best single-asset return |
| `backend/risk/metrics.py` | Return, volatility, Sharpe, Sortino, max drawdown, historical and parametric VaR, CVaR |
| `backend/optimization/pipeline.py` | Orchestrates fetch, estimate, optimise, score and frontier |
| `backend/evaluation/walk_forward.py` | Out-of-sample comparison of the return estimators |

## Design decisions

- **Single solver (cvxpy, Clarabel).** Max Sharpe is solved through the change of variables y = k*w, which makes it convex.
- **Simple returns** feed the optimizer and risk engine so portfolio return is the weighted sum of asset returns.
- **Model vs path metrics.** Expected return, volatility and Sharpe come from the estimator outputs the optimizer used. Sortino, drawdown, VaR and CVaR come from the in-sample daily series of the fixed-weight portfolio and are optimistic.
- **Return estimators.** `sample` is the baseline. `ewma` weights recent days more (half-life `EWMA_HALFLIFE_DAYS`, default 63). `shrinkage` pulls means toward the minimum-variance grand mean with an intensity computed from the data and returned as `shrinkage_intensity`.
- **Blocking work off the event loop.** `/optimize` is a plain `def`, so FastAPI runs it in its thread pool.

## Contract additions (non-breaking)

Request: optional `return_estimator`. Response: `min_variance_point`, `max_sharpe_point`, `return_estimator`, `shrinkage_intensity`. Types updated in `frontend/src/types/index.ts`. There is no UI control for the estimator yet; it is planned with the Phase 5 frontend design pass. The ML strategy fixes its historical component to `shrinkage` (see `PHASE_3.md`).

## Out-of-sample evaluation

```
python scripts/evaluate_estimators.py AAPL MSFT NVDA GOOGL META JPM GS BAC JNJ PFE UNH KO PG XOM CVX --start 2012-01-01 --end 2025-01-01
```

Fits on 504 trading days, holds for 63, rolls forward. Results are a single universe and period of current large caps (survivorship bias), with no costs, so treat them as indicative, not conclusive.

## Ticker search (any listed stock)

`GET /api/v1/search?q=` wraps Yahoo Finance search and returns stocks and ETFs only (symbol, name, exchange, type). The ConfigPanel has a combobox that uses it, so any listing can be added: Indian stocks use `.NS` (NSE) or `.BO` (BSE). Results show the exchange so the rupee listing can be told apart from a dollar ADR. Typed tickers that search does not return can be added as typed. Mixing currencies in one portfolio is not adjusted for.

## Explainability

Every number is explained for first-time users. The sidebar has a help tip on each section and plain-language option text. The results area shows a numbered, worked calculation (`ExplainPanel`): data window, per-stock return and swing, expected return, volatility, Sharpe, max drawdown, VaR and CVaR, each with the formula in LaTeX (KaTeX) and the user's own numbers substituted. The backend returns a `details` object so the frontend never recomputes anything.

## Dependency pins

`osqp==0.6.7.post3` and `qdldl==0.1.7.post5` are pinned because newer qdldl crashes on import on Windows when pandas has loaded pyarrow.

## Phase 2 checklist

- [x] Estimators with tests
- [x] Markowitz objectives with tests (random-portfolio dominance, closed form, target hit)
- [x] Frontier with monotonicity and endpoint tests
- [x] Risk metrics with known-value tests
- [x] Pipeline wired into `/optimize`, stub removed
- [x] Walk-forward evaluation script and tests
- [x] `black`, `isort`, `pytest` clean
- [x] Frontend type-check, lint and build clean
- [x] Live `/optimize` verified against Yahoo Finance
