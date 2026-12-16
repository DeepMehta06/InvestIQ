# Portfolio Optimization Engine

> A portfolio optimization platform that splits your money across stocks and shows every step of the maths. It compares a Historical mean-variance strategy and an ML-Enhanced strategy (Black-Litterman is planned), reports modern risk metrics, builds the efficient frontier, and explains each number in plain language with worked formulas.

---

## What it does

- Pick any stocks or ETFs on Yahoo Finance, including Indian listings (`.NS` for NSE, `.BO` for BSE), a date range, a strategy and a goal.
- Get the best split of your money, long-only and fully invested, plus Expected Return, Volatility, Sharpe, Sortino, Max Drawdown, VaR and CVaR.
- Every number in the UI comes with a plain-language explanation and a step-by-step worked calculation using your own results, written in LaTeX.
- The ML-Enhanced strategy trains a model on past price behaviour to forecast each stock's next month, blends the forecast with a cautious historical estimate, and shows a report card of how it did on months it had not seen. It is not guaranteed to beat the Historical strategy, and the app says so when it does not.

---

## Architecture Overview

```mermaid
graph TD
    UI["React + Zustand Frontend\n(Vite, TypeScript, Tailwind)"]
    API["FastAPI Backend\n(/api/v1)"]
    OPT["Optimization Core\n(cvxpy, Ledoit-Wolf, return estimators)"]
    ML["ML Return Forecaster\n(scikit-learn: Ridge + Random Forest)"]
    RISK["Risk Engine + Efficient Frontier"]
    BL["Black-Litterman Module\n(planned)"]
    DATA["Data Layer\n(yfinance + parquet cache)"]

    UI -->|"POST /optimize\nGET /search\nGET /health"| API
    API --> OPT
    OPT --> ML
    OPT --> RISK
    OPT -.-> BL
    OPT --> DATA
```

Full diagrams, the API contract and the technology decisions are in `docs/ARCHITECTURE.md`.

---

## Prerequisites

- Python 3.11 (the version this project is developed and tested on). 3.10 and 3.12 should work but are untested; 3.13 is not supported by the pinned dependency versions
- Node.js 20 or newer
- pip

---

## Backend Setup

Run everything from the repository root (the app is imported as `backend.main`).

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000
```

`requirements.txt` pins `osqp` and `qdldl` on purpose: newer `qdldl` crashes on import on Windows once pandas has loaded `pyarrow`.

### Manual API tests

With the server running, the backend can be checked on its own:

```bash
# Health check
curl http://localhost:8000/api/v1/health

# Search any stock or ETF
curl "http://localhost:8000/api/v1/search?q=reliance"

# Optimize (historical method; optional "return_estimator": sample | ewma | shrinkage)
curl -X POST http://localhost:8000/api/v1/optimize \
  -H "Content-Type: application/json" \
  -d '{
    "assets": ["AAPL","MSFT","NVDA","JPM","KO"],
    "start_date": "2022-01-01",
    "end_date": "2025-01-01",
    "method": "historical",
    "objective": "max_sharpe",
    "risk_free_rate": 0.05,
    "target_return": null,
    "bl_views": null
  }'
```

> `/optimize` downloads real prices from Yahoo Finance (cached in `CACHE_DIR`), so the first call needs internet access. The `bl` method returns a "not available yet" error until Phase 4.

ML-enhanced method (needs at least 3 years of history; the first call trains the models and can take 10 to 30 seconds, and repeats of the same request are cached):

```bash
curl -X POST http://localhost:8000/api/v1/optimize \
  -H "Content-Type: application/json" \
  -d '{
    "assets": ["AAPL","MSFT","JPM","XOM","JNJ"],
    "start_date": "2015-01-01",
    "end_date": "2025-01-01",
    "method": "ml",
    "objective": "max_sharpe",
    "ml_blend": 0.5
  }'
```

`ml_blend` (0 to 1, optional, default 0.5) is the weight on the ML forecast versus the cautious historical estimate. The response adds an `ml_details` block with per-stock forecasts, an out-of-sample report card against a naive baseline, and feature importances. See `docs/phases/PHASE_3.md` for the design and the evidence.

### Out-of-sample evaluation

Compare the return estimators with rolling train and test windows:

```bash
python scripts/evaluate_estimators.py AAPL MSFT NVDA JPM KO XOM --start 2015-01-01 --end 2025-01-01
```

Add `--with-ml` to also score the ML strategies and an equal-weight baseline (it retrains the models every window, so expect several minutes):

```bash
python scripts/evaluate_estimators.py AAPL MSFT JPM XOM JNJ KO --start 2010-01-01 --end 2025-01-01 --with-ml
```

### Backend checks

```bash
black backend/ --check
isort backend/ --check-only
pytest backend/tests/ -v --cov=backend --cov-report=term-missing
python scripts/run_phase_1.py     # runs all backend + frontend checks
```

---

## Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env      # set VITE_API_URL
npm run dev               # http://localhost:5173
```

Frontend checks:

```bash
npm run type-check
npm run lint
npm run build
```

---

## Environment Variables

Backend settings live in `backend/core/config.py` and can be overridden from a `.env` file in the repository root or from the environment (names are the setting names in upper case).

| Variable | Default | Description |
|---|---|---|
| `RISK_FREE_RATE` | `0.05` | Annual risk-free rate used in Sharpe and Sortino |
| `CACHE_DIR` | `./data_cache` | Where yfinance data is cached |
| `PORT` | `8000` | FastAPI port |
| `ML_BLEND_WEIGHT` | `0.5` | Default weight on the ML forecast for the ML strategy |
| `ML_HORIZON_DAYS` | `21` | Trading days the ML model forecasts ahead |
| `ML_MIN_HISTORY_DAYS` | `756` | Minimum history for the ML strategy (about 3 years) |
| `ML_CACHE_SIZE` | `16` | Trained forecasts kept in memory |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | Frontend API base URL (in `frontend/.env`) |

Other tunables (frontier points, VaR confidence, EWMA half-life, forest and Ridge parameters, feature windows) are listed in `backend/core/config.py`.

---

## Phase Status

| Phase | Status |
|---|---|
| Phase 1 — Foundation | ✅ Complete |
| Phase 2 — Core Optimization | ✅ Complete (historical method) |
| Phase 3 — ML Enhancement | ✅ Complete (backend and frontend) |
| Phase 4 — Black-Litterman | ⬜ Not started |
| Phase 5 — Frontend Charts | ⬜ Not started |

Phase 5 adds the interactive efficient-frontier chart, allocation chart and strategy comparison table. The results area currently shows the metrics, the ML panel and the worked explanations.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/health` | Service health check |
| GET | `/api/v1/search?q=` | Find stocks and ETFs by name or ticker (any Yahoo Finance listing, e.g. `reliance`, `TCS.NS`) |
| POST | `/api/v1/optimize` | Run portfolio optimization (`historical` or `ml`) |

---

## Limitations

- Risk metrics shown with a result are measured on the same history the weights were chosen from, so they look better than they would on unseen data. Only the ML accuracy scores are out of sample.
- The ML strategy is not guaranteed to beat the Historical one. In the walk-forward tests so far the result was mixed (see `docs/phases/PHASE_3.md`), and the app reports when the model does not beat a plain baseline.
- The risk-free rate defaults to 5% (a US-style figure) for every market, and stocks in different currencies are mixed without currency adjustment.
- Prices come from Yahoo Finance and depend on its availability. An American ADR and its home-market listing are different tickers with different prices.
- This is an educational and research tool, not financial advice.

---

## Documentation

| File | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | System design, pipelines, API contract, repository structure, technology decisions |
| `docs/DESIGN.md` | Visual identity and UX principles |
| `docs/RULES.md` | Coding rules and quality gates |
| `docs/phases/` | One file per phase: what was built, design decisions, evidence, checklist |

---

## Contributing

See `docs/RULES.md` before touching any file. Work happens directly on `main` in small, well-described commits.
