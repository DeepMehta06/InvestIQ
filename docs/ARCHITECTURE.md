# Portfolio Optimization Engine — System Architecture

> Canonical reference for how the system is structured, how data flows, and why each technology was chosen.
> All diagrams use Mermaid syntax. ASCII art is not permitted per RULES.md §11.

---

## 1. System overview

A quantitative portfolio construction engine. The user selects assets, a date range, and an optimization strategy. The backend fetches historical market data, runs the selected optimization pipeline (Historical Markowitz, ML-Enhanced, or Black-Litterman), and returns portfolio weights, risk metrics, and the full Efficient Frontier. The frontend shows the result with a step-by-step explanation of every number.

Implementation status: the Historical and ML-Enhanced pipelines, the risk engine, the frontier generator, ticker search, the worked-calculation explanations, accounts and persistence (section 11), the walk-forward backtest API and the full frontend (section 12) are built. Black-Litterman (section 5) is planned.

```mermaid
flowchart TD
    subgraph USER["User"]
        U["Analyst / Student"]
    end

    subgraph FE["Frontend — React + TypeScript"]
        CP["ConfigPanel\n(assets with search, dates, strategy, objective, ML blend, BL views)"]
        MR["MetricsRow\n(Return, Volatility, Sharpe, Drawdown, VaR, CVaR)"]
        MLP["MLPanel + ExplainPanel\n(forecasts, report card, worked calculations)"]
        EF["EfficientFrontierChart — planned\n(interactive scatter + hover tooltips)"]
        AC["AllocationChart — planned\n(horizontal bar, weights by asset)"]
        CT["ComparisonTable — planned\n(Historical vs ML vs BL)"]
    end

    subgraph API["Backend API — FastAPI (Python)"]
        OPT["POST /api/v1/optimize"]
        SRCH["GET /api/v1/search"]
        HLTH["GET /api/v1/health"]
    end

    subgraph PIPE["Optimization Pipeline"]
        DATA["Data Layer\nyfinance → daily prices → simple returns"]
        PRE["Preprocessing\nclean, align, compute covariance matrix"]
        TRAD["Historical Pipeline\nreturn estimator → Markowitz → weights"]
        ML["ML Pipeline\nfeatures → Ridge + Random Forest → forecast → blend with history → Markowitz"]
        BL["Black-Litterman Pipeline — planned\nmarket equilibrium + user views → adjusted returns → Markowitz"]
        RISK["Risk Engine\nSharpe, Sortino, VaR, CVaR, Max Drawdown"]
        FRONT["Frontier Generator\n500-point Efficient Frontier"]
    end

    U -->|selects assets, strategy| CP
    CP -->|POST /optimize| OPT
    OPT --> DATA
    DATA --> PRE
    PRE --> TRAD
    PRE --> ML
    PRE --> BL
    TRAD --> RISK
    ML --> RISK
    BL --> RISK
    RISK --> FRONT
    FRONT -->|weights, metrics, frontier points| OPT
    OPT -->|JSON response| FE
    MR --> U
    MLP --> U
    EF --> U
    AC --> U
    CT --> U
```

---

## 2. Data pipeline

```mermaid
flowchart TD
    A["User input\nassets: AAPL, MSFT, NVDA ...\nstart_date, end_date"]
    B["yfinance\nfetch daily OHLCV data"]
    C["Raw price DataFrame\nshape: (trading_days × n_assets)"]
    D["Data cleaning\ndrop missing, forward-fill gaps, align dates"]
    E["Simple returns\nP_t / P_{t-1} - 1\nshape: (trading_days-1 × n_assets)"]
    F["Expected returns vector\nμ shape: (n_assets,)\nsample, EWMA or shrinkage"]
    G["Covariance matrix\nΣ shape: (n_assets × n_assets)"]
    H["Ledoit-Wolf shrinkage\n(regularised Σ)"]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    E --> G
    G --> H
    F --> |"to Traditional pipeline"| I1["Traditional Optimizer"]
    H --> |"to all pipelines"| I1
    F --> |"to ML pipeline"| I2["ML Optimizer"]
    H --> I2
    F --> |"to BL pipeline"| I3["BL Optimizer"]
    H --> I3
```

---

## 3. Traditional Markowitz pipeline

```mermaid
flowchart TD
    A["μ (n_assets,) — historical mean returns\nΣ (n_assets × n_assets) — covariance matrix"]

    subgraph OBJ["Objective selection"]
        O1["Minimum Variance\nmin wᵀΣw\ns.t. Σw=1, w≥0"]
        O2["Maximum Sharpe\nmax (wᵀμ - Rf) / sqrt(wᵀΣw)\ns.t. Σw=1, w≥0"]
        O3["Target Return\nmin wᵀΣw\ns.t. wᵀμ=target, Σw=1, w≥0"]
    end

    B["cvxpy (Clarabel)\nconvex solver"]
    C["Optimal weights vector\nw* shape: (n_assets,)"]

    A --> OBJ
    OBJ --> B
    B --> C
```

---

## 4. ML-enhanced pipeline

```mermaid
flowchart TD
    A["Daily simple returns\nshape: (trading_days × n_assets)"]

    subgraph FE_ENG["Feature engineering: one row per (date, stock), past data only"]
        F1["ret_5d, ret_21d, ret_63d, ret_126d\ncompounded trailing returns"]
        F2["vol_21d, vol_63d\nrolling daily standard deviation"]
        F3["ma_ratio\n20-day / 60-day average price - 1"]
        F4["drawdown\nprice / trailing 252-day high - 1"]
        LBL["Label: compounded return over the next 21 trading days"]
    end

    subgraph VAL["Walk-forward validation (5 expanding folds, 21-day purge gap)"]
        R["Ridge\nstandardised features, alpha from settings"]
        RF["Random Forest\n200 trees, depth 5, 50 per leaf, 1/3 of features per split"]
        W["Ensemble weights ∝ 1 / out-of-sample MSE"]
        REP["Report card vs naive baseline\nr2, hit rate, rank IC"]
    end

    C["Refit on all history, predict each stock's next 21 days\nannualise × 252/21"]
    BL2["Blend: μ = (1 - b) × μ_shrinkage + b × μ_ML  (b = 0.5 default)"]
    D["Markowitz optimizer, frontier and risk metrics\n(unchanged from the historical pipeline)"]
    E["ML-enhanced weights + ml_details"]

    A --> FE_ENG
    FE_ENG --> VAL
    R --> W
    RF --> W
    W --> REP
    VAL --> C
    C --> BL2
    BL2 --> D
    D --> E
```

Key rules:

- **No look-ahead.** Every feature at date t uses returns up to and including t. The label uses only returns after t. The final 21 dates have no label and are used only as the rows to predict from.
- **One pooled model.** It trains on every (date, stock) row together, so it has far more examples than one model per stock.
- **Purged walk-forward folds.** Dates are cut into `ml_cv_splits + 1` blocks. Fold k tests on block k and trains on dates at least one horizon before it, so no training label reaches into the test period.
- **Fair baseline.** Scores compare against a naive predictor that always guesses the average month seen in training.
- **Blend, not raw ML.** Markowitz amplifies errors in its expected-return input, so raw forecasts alone would concentrate the portfolio. The blend base is fixed to the `shrinkage` estimator (`ML_BLEND_BASE_ESTIMATOR`).
- **Cache.** Trained forecasts are cached in memory per exact returns data and settings (`ML_CACHE_SIZE` entries), because training takes several seconds.
- **Minimum history.** 756 trading days (about 3 years), because the 252-day high feature consumes the first year.

---

## 5. Black-Litterman pipeline (planned, Phase 4)

Not implemented yet: `method: "bl"` returns a "not available yet" error. The design below is the target.

```mermaid
flowchart TD
    A["Market equilibrium returns\nΠ = δ × Σ × w_market\n(implied by market-cap weights)"]
    B["User views matrix P\n(k × n_assets) — which assets each view is about"]
    C["View returns vector Q\n(k,) — expected return per view"]
    D["View confidence matrix Ω\n(k × k) diagonal — uncertainty per view"]

    subgraph BL["Black-Litterman formula"]
        E["Posterior expected returns\nμ_BL = [(τΣ)⁻¹ + PᵀΩ⁻¹P]⁻¹ × [(τΣ)⁻¹Π + PᵀΩ⁻¹Q]"]
    end

    F["Markowitz optimizer\n(μ replaced by μ_BL)"]
    G["BL-adjusted weights\nw_BL shape: (n_assets,)"]

    A --> BL
    B --> BL
    C --> BL
    D --> BL
    BL --> F
    F --> G
```

---

## 6. Risk engine

```mermaid
flowchart TD
    A["Portfolio weights w*\nExpected returns μ\nCovariance matrix Σ\nHistorical return series"]

    subgraph METRICS["Risk metrics computed"]
        M1["Expected Return\nRp = wᵀμ (annualised × 252)"]
        M2["Volatility\nσp = sqrt(wᵀΣw) (annualised × sqrt(252))"]
        M3["Sharpe Ratio\n(Rp - Rf) / σp\nRf = 0.05 (configurable)"]
        M4["Sortino Ratio\n(Rp - Rf) / σ_downside"]
        M5["Maximum Drawdown\nmax peak-to-trough decline\non cumulative return series"]
        M6["Historical VaR (95%)\n5th percentile of daily return distribution"]
        M7["CVaR (95%)\nmean of returns below VaR threshold"]
        M8["Parametric VaR (95%)\nμp - 1.645 × σp (daily)"]
    end

    A --> METRICS
    METRICS --> OUT["Risk report dict\nall metrics + weights"]
```

---

## 7. Efficient Frontier generator

```mermaid
flowchart TD
    A["Target return range\nlinspace(min_return, max_return, 500)"]
    B["For each target return:\nsolve min-variance portfolio\n→ (volatility, return, weights)"]
    C["Frontier point list\n500 × (volatility, return, weights_dict)"]
    D["Special portfolios identified:\n★ Max Sharpe\n● Min Variance"]

    A --> B
    B --> C
    C --> D
    D --> OUT["Frontier payload\nincluded in API response"]
```

---

## 8. API contract

This is the interface between the backend and the frontend. The TypeScript types in `frontend/src/types/index.ts` and the Pydantic models in `backend/api/models.py` must change together with this section, and new fields are added as optional so existing clients keep working.

### `POST /api/v1/optimize`

**Request:**
```json
{
  "assets": ["AAPL", "MSFT", "NVDA", "JPM", "XOM", "KO"],
  "start_date": "2022-01-01",
  "end_date": "2026-01-01",
  "method": "historical",
  "objective": "max_sharpe",
  "risk_free_rate": 0.05,
  "target_return": null,
  "bl_views": null,
  "return_estimator": "sample"
}
```

`return_estimator` options (optional, default `"sample"`): `"sample"` | `"ewma"` | `"shrinkage"`. Ignored by the `ml` method, which always blends with `"shrinkage"`.
`ml_blend` (optional, `ml` method only): weight on the ML forecast from 0 to 1. Defaults to 0.5. Values outside 0 to 1 are rejected with a 422.
`method` options: `"historical"` | `"ml"` | `"bl"` (`bl` returns a "not available yet" error until Phase 4)
`objective` options: `"max_sharpe"` | `"min_variance"` | `"target_return"`

For Black-Litterman, `bl_views` shape:
```json
{
  "bl_views": [
    { "asset": "NVDA", "expected_return": 0.25, "confidence": 0.70 },
    { "asset": "KO",   "expected_return": 0.06, "confidence": 0.90 }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "weights": {
      "AAPL": 0.22,
      "MSFT": 0.28,
      "NVDA": 0.12,
      "JPM":  0.16,
      "XOM":  0.10,
      "KO":   0.12
    },
    "metrics": {
      "expected_return": 0.147,
      "volatility":      0.112,
      "sharpe_ratio":    1.21,
      "sortino_ratio":   1.45,
      "max_drawdown":   -0.134,
      "var_95":         -0.028,
      "cvar_95":        -0.041,
      "var_95_parametric": -0.026
    },
    "frontier": [
      {
        "volatility": 0.089,
        "expected_return": 0.092,
        "sharpe": 0.47,
        "weights": { "AAPL": 0.10, "MSFT": 0.35, ... }
      }
    ],
    "min_variance_point": { "volatility": 0.081, "expected_return": 0.071, "sharpe": 0.26, "weights": { "...": 0.0 } },
    "max_sharpe_point": { "volatility": 0.112, "expected_return": 0.147, "sharpe": 1.21, "weights": { "...": 0.0 } },
    "method": "historical",
    "objective": "max_sharpe",
    "return_estimator": "sample",
    "shrinkage_intensity": null,
    "ml_details": null,
    "assets": ["AAPL", "MSFT", "NVDA", "JPM", "XOM", "KO"],
    "date_range": { "start": "2022-01-01", "end": "2026-01-01" }
  },
  "error": null
}
```

`ml_details` is `null` for the historical method. For `method: "ml"` it holds (values illustrative):

```json
{
  "horizon_days": 21,
  "as_of": "2025-12-31",
  "annualisation_factor": 12.0,
  "blend_weight": 0.5,
  "base_estimator": "shrinkage",
  "model_weights": { "ridge": 0.499, "random_forest": 0.501 },
  "stocks": [
    {
      "ticker": "AAPL",
      "features": { "ret_5d": 0.01, "ret_21d": 0.03, "...": 0.0 },
      "ridge": 0.009,
      "random_forest": 0.010,
      "ensemble": 0.0094,
      "ml_annual_return": 0.112,
      "historical_annual_return": 0.198,
      "blended_annual_return": 0.155
    }
  ],
  "validation": {
    "n_folds": 5,
    "n_test_rows": 9350,
    "test_start": "2017-06-27",
    "test_end": "2024-11-29",
    "scores": {
      "ridge":         { "mse": 0.0054, "r2_vs_naive": -0.014, "hit_rate": 0.60, "rank_ic": -0.07 },
      "random_forest": { "mse": 0.0054, "r2_vs_naive": -0.012, "hit_rate": 0.60, "rank_ic": -0.01 },
      "ensemble":      { "mse": 0.0054, "r2_vs_naive": -0.007, "hit_rate": 0.61, "rank_ic": -0.04 },
      "naive":         { "mse": 0.0054, "r2_vs_naive": 0.0,    "hit_rate": 0.61, "rank_ic": null }
    }
  },
  "importances": {
    "ridge":         { "ret_21d": 0.0, "...": 0.0 },
    "random_forest": { "ret_21d": 0.0, "...": 0.0 }
  }
}
```

`r2_vs_naive` above zero means the model beat guessing the average month on unseen data; below zero means it did worse. `rank_ic` is `null` with fewer than three stocks. Ridge importances are signed standardised coefficients; forest importances sum to one.

`analytics` (added in the frontend redesign, optional for older saved results) holds in-sample chart data: `correlation` and `covariance` matrices, Euler `risk_contributions` (`weight`, `contribution`, `share`, summing to portfolio volatility), downsampled `series` of growth, drawdown and rolling volatility for the portfolio and an equal-weight basket, and a daily-return `histogram` with `var_95` and `cvar_95`. `analytics.sample` is always `"in_sample"`.

### `POST /api/v1/backtest`

Walk-forward, out-of-sample comparison of every strategy over identical windows.

```json
{ "assets": ["AAPL","MSFT","NVDA"], "start_date": "2018-01-01", "end_date": "2025-01-01",
  "objective": "max_sharpe", "risk_free_rate": 0.05, "train_days": 504, "test_days": 63, "include_ml": false }
```

`objective` is `max_sharpe` or `min_variance`; `train_days` 126 to 2016; `test_days` 5 to 252; 2 to 30 assets. The response `data` has `sample: "out_of_sample"`, the window plan (`n_windows`, `first_test_date`, `last_test_date`), `transaction_costs: null`, and per strategy (`sample`, `ewma`, `shrinkage`, `equal_weight`, plus `ml_blend` and `ml_raw` when `include_ml`) a `summary` (annual return, volatility, Sharpe, max drawdown, total return, average one-way turnover, windows and failed windows), downsampled `series` (wealth, drawdown, rolling 63-day volatility and Sharpe) and every holding `period` with its return, turnover and weights.

### Accounts: `/api/v1/auth/*`

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create an account and sign in (201) |
| POST | `/auth/login` | Sign in; 401 on bad credentials, 429 after 5 failures in 15 minutes |
| POST | `/auth/logout` | End the current session |
| GET | `/auth/me` | Current user and the session's CSRF token (401 when signed out) |
| PATCH | `/auth/me` | Change display name |
| DELETE | `/auth/me` | Delete the account and all its data (password required) |
| POST | `/auth/password/change` | Change password; signs out other sessions |
| POST | `/auth/password/forgot` | Send a reset link (always 202, never reveals whether the account exists) |
| POST | `/auth/password/reset` | Set a new password from a single-use token; signs out every session |

Auth responses return `{ "user": {...}, "csrf_token": "..." }`. Every POST, PATCH or DELETE made with a session cookie must carry `X-CSRF-Token`.

### Saved analyses and history

| Method | Path | Purpose |
|---|---|---|
| GET | `/analyses?kind=` | List the user's saved analyses with summaries |
| POST | `/analyses` | Save `{kind, name, notes, request, result}` |
| GET | `/analyses/{id}` | One analysis with its full request and result |
| PATCH | `/analyses/{id}` | Rename or edit notes |
| DELETE | `/analyses/{id}` | Delete permanently |
| GET | `/history?limit=` | Recent runs, recorded automatically for signed-in users |
| DELETE | `/history` | Clear run history |

Another user's analysis answers 404, never 403, so ids cannot be probed.

### `GET /api/v1/health`

**Response:**
```json
{
  "success": true,
  "data": {
    "status": "ok",
    "version": "0.1.0"
  },
  "error": null
}
```

### `GET /api/v1/search?q=<text>`

Finds stocks and ETFs on Yahoo Finance by company name or ticker (1 to 50 characters). Indian listings end in `.NS` (NSE) or `.BO` (BSE).

**Response:**
```json
{
  "success": true,
  "data": [
    { "symbol": "TCS.NS", "name": "Tata Consultancy Services Limited", "exchange": "NSE", "type": "EQUITY" }
  ],
  "error": null
}
```

### Error response shape (all endpoints)

```json
{
  "success": false,
  "data": null,
  "error": "Insufficient data: NVDA has fewer than 252 trading days in the selected range."
}
```

---

## 9. Repository structure

```
portfolio-optimizer/
├── backend/
│   ├── analyses/
│   │   └── routes.py              # Saved analyses and run history (per user)
│   ├── api/
│   │   ├── errors.py              # ApiError rendered in the standard envelope
│   │   ├── models.py              # Request validation
│   │   └── routes.py              # Health, search, optimize, backtest
│   ├── auth/
│   │   ├── dependencies.py        # Session lookup and CSRF enforcement
│   │   ├── mailer.py              # Reset links by SMTP or backend log
│   │   ├── rate_limit.py          # Failed sign-in limiter
│   │   ├── routes.py              # Register, login, logout, profile, reset, delete
│   │   └── security.py            # argon2id hashing, tokens, digests
│   ├── db/
│   │   ├── database.py            # Engine, sessions, schema bootstrap
│   │   └── models.py              # users, auth_sessions, reset tokens, analyses, run_history
│   ├── core/
│   │   ├── config.py              # Settings, constants, env vars
│   │   └── logger.py              # Logging setup
│   ├── data/
│   │   ├── fetcher.py             # yfinance wrapper, caching
│   │   └── search.py              # Ticker search
│   ├── ml/
│   │   ├── features.py            # Leak-free features and 21-day labels
│   │   └── forecaster.py          # Ridge + Random Forest, walk-forward scoring
│   ├── optimization/
│   │   ├── estimators.py          # Expected returns + Ledoit-Wolf covariance
│   │   ├── markowitz.py           # Traditional optimizer
│   │   ├── pipeline.py            # Orchestrates a full optimize request
│   │   ├── ml_optimizer.py        # Blends ML forecasts into optimizer inputs, cache
│   │   ├── black_litterman.py     # BL model (Phase 4)
│   │   └── frontier.py            # Efficient Frontier generator
│   ├── risk/
│   │   ├── analytics.py           # Correlation, risk contributions, series, histogram
│   │   └── metrics.py             # All risk metric calculations
│   ├── evaluation/
│   │   ├── backtest.py            # Chart-ready walk-forward payload for the API
│   │   └── walk_forward.py        # Out-of-sample strategy comparison
│   ├── tests/
│   │   ├── test_markowitz.py
│   │   ├── test_features.py
│   │   ├── test_forecaster.py
│   │   ├── test_ml_optimizer.py
│   │   ├── test_walk_forward.py
│   │   ├── test_black_litterman.py   # Phase 4
│   │   ├── test_risk_metrics.py
│   │   └── test_api.py
│   └── main.py                    # FastAPI entry point
├── frontend/
│   ├── src/
│   │   ├── app/                   # AppLayout (sidebar, top bar), CommandMenu, guards, route errors
│   │   ├── auth/                  # AuthProvider and useAuth (session via cookie, CSRF token in memory)
│   │   ├── theme/                 # Light and dark token sets
│   │   ├── components/
│   │   │   ├── brand/             # Seal (guilloche from weights), Wordmark, Serial, Microprint
│   │   │   ├── charts/            # Frontier, allocation, heatmap, time series, histogram, risk shares
│   │   │   ├── results/           # Metrics, allocation, frontier, risk, findings, save dialog
│   │   │   ├── ResultsArea/       # MLPanel, ExplainPanel, MLExplainSteps (worked LaTeX maths)
│   │   │   ├── ConfigPanel/       # Asset search and chips, strategy, objective, model blend
│   │   │   ├── marketing/         # Public header and footer
│   │   │   ├── ui/                # shadcn/Radix primitives restyled to tokens
│   │   │   ├── vendor/react-bits/ # Magnet (with licence)
│   │   │   └── common/            # InfoTip, Tex, Figure, Notice, EmptyState, PageHeader
│   │   ├── pages/                 # public/, auth/, app/
│   │   ├── hooks/                 # useOptimize, useBacktest, useAnalyses, useTickerSearch, useLenis
│   │   ├── store/                 # usePortfolioStore, useBacktestStore
│   │   ├── services/apiService.ts # The only module that calls the backend
│   │   ├── lib/                   # guilloche, findings, exporters, utils
│   │   ├── types/index.ts         # API contract types
│   │   └── styles/global.css      # Design tokens, base styles, print styles
│   └── package.json
├── docs/
│   ├── RULES.md
│   ├── ARCHITECTURE.md            # This file
│   ├── DESIGN.md
│   └── phases/
│       ├── PHASE_1.md
│       ├── PHASE_1_BACKEND.md
│       ├── PHASE_2.md
│       └── PHASE_3.md
├── scripts/
│   ├── run_phase_1.py             # Runs all backend + frontend checks
│   └── evaluate_estimators.py     # Out-of-sample strategy comparison
├── runs/                          # Phase status files — gitignored
├── .env.example
├── .gitignore
├── requirements.txt
└── README.md
```

---

## 10. Technology decisions

| Decision | Choice | Reason |
|---|---|---|
| Backend framework | FastAPI | Async, automatic OpenAPI docs, clean request/response typing |
| Data source | yfinance | Free, reliable, covers all required global equities |
| Optimization solver | cvxpy (Clarabel) | One solver for every objective and the frontier; convex, deterministic, parametrised re-solves for the 500-point frontier. scipy is used only for statistics (normal quantile) |
| Covariance estimation | Ledoit-Wolf shrinkage | More stable than sample covariance with < 5 years of data |
| Expected-return estimation | Selectable: sample mean, EWMA, shrinkage | Plain means are noisy; alternatives are compared out-of-sample with the walk-forward script |
| Return type | Simple (arithmetic) returns | Portfolio return is then exactly the weighted sum of asset returns |
| ML models | Ridge Regression + Random Forest, one pooled model across stocks | Interpretable, low overfitting risk, fast to retrain; pooling gives far more training rows than one model per stock |
| ML ensemble weights | Inverse out-of-sample MSE | Data-driven, and equal skill gives about 50/50 without a special case |
| ML forecast use | Blended 50/50 with the shrinkage estimate, not used raw | Markowitz amplifies input error; raw forecasts concentrate the portfolio and can make max Sharpe infeasible |
| ML validation | Expanding-window walk-forward with a one-horizon purge gap | Overlapping 21-day labels would otherwise leak between train and test |
| ML honesty | Report card against a naive average-month baseline, shown to the user | Skill is not assumed; the UI reports when the models do not beat the baseline |
| Frontend framework | React 19 with Vite | Component model suits the multi-panel dashboard; fast dev server and build |
| Maths rendering | KaTeX | Renders the worked formulas in LaTeX with the user's own numbers |
| Charting library | Recharts | React-native, composable, hover interactions built-in |
| Frontend state | Zustand | Lightweight, no boilerplate, sufficient for this scale |
| Styling | Tailwind CSS | Enforces the design token system, no CSS file sprawl |
| Language (frontend) | TypeScript (strict) | Catches API contract mismatches at compile time |
| Persistence | SQLAlchemy 2 + SQLite (PostgreSQL by URL) | No external service to run locally; same code in production |
| Password hashing | argon2id (`argon2-cffi`) | Memory-hard, current OWASP recommendation |
| Sessions | Server-side, opaque token in an httpOnly cookie | Revocable on logout and password change; nothing readable by scripts |
| UI primitives | shadcn/ui on Radix, restyled | Accessible behaviour without importing a foreign visual style |
| Motion | GSAP + ScrollTrigger; Lenis on public pages | Orchestrated, cleaned up by `useGSAP`; the app keeps native scrolling |

---

## 11. Accounts and persistence

```mermaid
flowchart LR
    B["Browser"] -->|"httpOnly session cookie + X-CSRF-Token"| A["FastAPI auth dependencies"]
    A --> S["auth_sessions (SHA-256 of token)"]
    A --> U["users (argon2id hash)"]
    A --> R["password_reset_tokens (hashed, 30 min, single use)"]
    A --> N["analyses (request, result, summary)"]
    A --> H["run_history"]
    R -->|"SMTP when configured, else backend log"| M["Reset e-mail"]
```

- SQLAlchemy 2 with SQLite by default (`DATABASE_URL`, file `investiq.db`); any SQLAlchemy URL such as PostgreSQL works without code changes. Tables are created on startup.
- Session cookies are random 256-bit tokens; only their SHA-256 is stored. `SameSite=Lax`, `HttpOnly`, `Secure` via `COOKIE_SECURE=true` in production.
- CSRF: every unsafe request with a session must send the session's CSRF token in `X-CSRF-Token`.
- The login limiter is in memory per process; a multi-process deployment needs a shared store.
- Price cache: one download per basket at a time, written atomically, unreadable files discarded and refetched.

## 12. Frontend

React 19, React Router 7 (lazy routes), Zustand, Tailwind 3 with CSS-variable tokens, shadcn/Radix primitives, Recharts, KaTeX, GSAP and Lenis (public pages only). The API is called through `services/apiService.ts` only; in development Vite proxies `/api` to the backend (`INVESTIQ_API_ORIGIN`, default `http://127.0.0.1:8000`) so the session cookie is first-party.

| Route | Page |
|---|---|
| `/` | Landing (live result from the engine) |
| `/methodology` | Methodology with formulas and limitations |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password` | Accounts |
| `/app` | Overview (protected) |
| `/app/optimize` | Optimizer |
| `/app/strategy-lab` | Methods, ML diagnostics, evidence |
| `/app/risk` | Risk analytics |
| `/app/backtest` | Walk-forward backtesting |
| `/app/reports`, `/app/reports/:id` | Research reports and exports |
| `/app/saved` | Saved analyses and run history |
| `/app/settings` | Profile, password, theme, data |
