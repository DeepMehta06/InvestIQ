# Phase 3 - ML Enhancement

Adds the `ml` method. A learner forecasts each stock's return over the next month from past price behaviour; the forecast is blended with a cautious historical estimate and handed to the same Markowitz optimizer, frontier and risk engine as Phase 2. Black-Litterman still returns "not available yet" until Phase 4.

Status: complete, backend and frontend.

## What was built

| Module | Responsibility |
|---|---|
| `backend/ml/features.py` | One row per (date, stock): eight clues from past data only, plus the label (compounded return over the next 21 trading days). Separates labelled training rows from the latest rows to predict from |
| `backend/ml/forecaster.py` | Pooled Ridge and Random Forest, expanding-window walk-forward scoring with a purge gap, inverse-MSE ensemble weights, final refit and forecast, feature importances |
| `backend/optimization/ml_optimizer.py` | Annualises the forecast, blends it with the historical estimate, serialises `ml_details`, caches trained forecasts |
| `backend/optimization/pipeline.py` | `ml` method wired in next to `historical` |
| `backend/evaluation/walk_forward.py` | `compare_with_ml`: six strategies over identical rolling windows |
| `scripts/evaluate_estimators.py` | `--with-ml` flag for the comparison |

## Frontend

| Piece | Responsibility |
|---|---|
| `ConfigPanel/StrategyToggle.tsx` | ML-Enhanced option is live (no phase badge) |
| `ConfigPanel/BlendControl.tsx` | "Model Blend" slider, 0 to 100% in steps of 5, shown only for the ML strategy; sends `ml_blend` |
| `ResultsArea/MLPanel.tsx` | Verdict (beat, matched or lost to the plain "average month" guess), per-stock forecast table (model, past average, mixed, your money), report card, and the clues the forest leaned on most |
| `ResultsArea/MLExplainSteps.tsx` | Four extra numbered steps in the walkthrough, each with LaTeX formulas and the user's own numbers: the clues, the two models' forecasts, the mix with history, and the accuracy report card. The stock holding the most money is the worked example |
| `ResultsArea/explain/` | `Step`, `Formula` and `Prose`, extracted from `ExplainPanel` so both panels share them |
| `utils/ml.ts` | Plain-language clue names, clue formatting, and the verdict rule (within 0.5% of the guess counts as a tie) |

Behaviour worth knowing:

- The verdict is derived only from the backend's out-of-sample score. It reads "The model did not beat a plain guess" whenever the ensemble was less accurate than the baseline, and it says so in warning colours rather than hiding it.
- While the model trains the results area shows a status line explaining that the first run can take 10 to 30 seconds; the Optimize button reads "Training model…".
- Steps after the ML steps are renumbered automatically, so the Historical and ML walkthroughs share the same maths for expected return, volatility, Sharpe, drawdown, VaR and CVaR.
- Verified live against the running backend: a 5-stock, 2021 to 2025 ML run returned in about 7 seconds. On that run the model scored worse than the plain guess (ensemble skill about -34%), the panel reported it as such, and every worked number in the walkthrough matched the tables.

## The clues (features)

| Feature | Meaning |
|---|---|
| `ret_5d`, `ret_21d`, `ret_63d`, `ret_126d` | Compounded return over the last 5, 21, 63 and 126 trading days |
| `vol_21d`, `vol_63d` | Standard deviation of daily returns over the last 21 and 63 days |
| `ma_ratio` | 20-day average price divided by 60-day average price, minus 1 |
| `drawdown` | Price divided by its trailing 252-day high, minus 1 (never above zero) |

All window lengths, the horizon and the minimum history are settings in `backend/core/config.py`, so none are hardcoded.

## Design decisions

- **No look-ahead.** Features at date t use returns up to t; the label uses only returns after t. The final 21 dates have no label and are never trained on. Tests assert that rewriting the future leaves earlier features unchanged and that a truncated history reproduces the full table's row for the same date.
- **One-month horizon.** Daily moves are mostly noise, so the model predicts the next 21 trading days. The forecast is annualised linearly (x 252/21), matching how the historical estimators annualise a daily mean.
- **One pooled model.** Training on all stocks together gives far more rows than a model per stock. Stocks share the same features, so no per-stock identity is needed.
- **Purged walk-forward validation.** Dates are cut into `ML_CV_SPLITS + 1` blocks; each fold tests on one block and trains on dates at least one horizon earlier, so no training label overlaps the test period.
- **Ensemble weights from out-of-sample error.** Weight is proportional to 1 / MSE for each model, so equal skill gives about 50/50.
- **Fixed Ridge strength.** `RIDGE_ALPHA` is a setting rather than tuned, because tuning on the same out-of-sample folds would flatter the reported score; with standardised features and thousands of rows it matters little.
- **Forest regularisation.** 200 trees, depth 5, at least 50 rows per leaf, one third of features per split, fixed seed. Predictions are deterministic.
- **Blend, not raw ML.** `mu = (1 - blend) * mu_shrinkage + blend * mu_ML`, default blend 0.5 (`ML_BLEND_WEIGHT`, or `ml_blend` per request). Markowitz amplifies errors in expected returns, so raw forecasts tend to concentrate the portfolio. The historical component is always the shrinkage estimator.
- **Covariance** is the same Ledoit-Wolf estimate as the historical method.
- **Cache.** Trained forecasts are cached in memory per exact returns data and settings (`ML_CACHE_SIZE`, default 16). First call on a 5-stock, 10-year request took about 14 seconds on a development machine; the same request again took about 2 seconds. Timings vary by machine.
- **Minimum history.** 756 trading days (about 3 years). Shorter ranges return a plain-language error asking for a wider date range.

## Contract additions (non-breaking)

Request: optional `ml_blend` (0 to 1, ml method only). Response: `ml_details`, `null` for the historical method. For the ml method `return_estimator` in the response is `shrinkage` (the blend base) and `shrinkage_intensity` is that estimator's value. Full shape in `docs/ARCHITECTURE.md` section 8. The matching types (`MLDetails`, `MLStock`, `MLScore`, `MLValidation`) are in `frontend/src/types/index.ts`.

## What the report card says, honestly

Every ml response includes out-of-sample scores for Ridge, the forest, the ensemble and a naive baseline that always predicts the average month seen in training:

- `r2_vs_naive`: above zero means better than guessing the average month on unseen data.
- `hit_rate`: share of rows where the forecast had the right sign. The naive baseline also scores well here because most months are positive, so compare against it.
- `rank_ic`: mean per-date rank correlation between forecasts and realised returns across stocks (needs three or more stocks).

Neighbouring 21-day labels overlap, so there are far fewer independent test observations than rows. The scores are descriptive, not significance tests.

## Out-of-sample evidence

```
python scripts/evaluate_estimators.py AAPL MSFT JPM XOM JNJ KO --start 2010-01-01 --end 2025-01-01 --with-ml
python scripts/evaluate_estimators.py RELIANCE.NS TCS.NS HDFCBANK.NS INFY.NS ITC.NS HINDUNILVR.NS --start 2010-01-01 --end 2025-01-01 --with-ml
```

Each window trains on 1008 trading days, holds for 63, then rolls forward (about 42 windows per basket). Max Sharpe objective, risk-free rate 5% for both baskets.

| Strategy | US Sharpe | India Sharpe |
|---|---|---|
| sample | 0.65 | 0.55 |
| ewma | 0.71 | 0.39 |
| shrinkage | 0.63 | 0.74 |
| equal weight | 0.71 | 0.89 |
| ml_blend | 0.91 | 0.60 |
| ml_raw | 0.87 | 0.72 |

Reading: ML blended had the best Sharpe in the US basket and finished below equal weight and shrinkage in the Indian basket, though its drawdown (-28.6%) was shallower than every non-ML strategy there (raw ML was shallower still at -26.7%). Raw ML had the deepest US drawdown (-40.5%) and failed 2 of 42 Indian windows; the likely cause is forecasts all below the risk-free rate leaving max Sharpe infeasible (not verified). The result is mixed. It does not show that ML is reliably better.

Limits: two baskets of well-known large caps picked with hindsight (survivorship bias), no transaction costs, no significance test, a US-style risk-free rate applied to the Indian basket, and no currency adjustment. Compare strategies within a basket, not across baskets. A separate single `/optimize` run on 5 US stocks (2015 to 2025) scored the forecaster's own purged folds and also showed no skill (ensemble r2 vs naive about -0.7%, rank IC about -0.04).

## Settings (backend/core/config.py, overridable via .env)

`RF_N_ESTIMATORS`, `RF_MAX_DEPTH`, `RF_MIN_SAMPLES_LEAF`, `RF_MAX_FEATURES`, `RIDGE_ALPHA`, `ML_HORIZON_DAYS`, `ML_MIN_HISTORY_DAYS`, `ML_MOMENTUM_WINDOWS`, `ML_VOLATILITY_WINDOWS`, `ML_MA_SHORT_DAYS`, `ML_MA_LONG_DAYS`, `ML_HIGH_WINDOW_DAYS`, `ML_CV_SPLITS`, `ML_RANDOM_SEED`, `ML_N_JOBS`, `ML_BLEND_WEIGHT`, `ML_BLEND_BASE_ESTIMATOR`, `ML_CACHE_SIZE`, `ML_EVAL_TRAIN_DAYS`.

## Phase 3 checklist

- [x] Leak-free feature builder with tests
- [x] Pooled Ridge + Random Forest forecaster with purged walk-forward scoring
- [x] Signal and noise tests (models learn planted drift, show no skill on pure noise)
- [x] Blended expected returns, `ml_blend` request field, `ml_details` response block
- [x] Forecast cache
- [x] `ml` method wired into `/optimize`; Black-Litterman still unavailable
- [x] Walk-forward comparison with raw ML and equal-weight baseline
- [x] `black`, `isort`, `pytest` clean (104 tests)
- [x] Frontend: enable the ML option, types for `ml_details`, forecast table, report card, worked explanation panel, blend control
- [x] Frontend type-check, lint and build clean
- [x] Live check of the ml method in the browser (desktop; the phone-width layout is a known gap, see below)

Known gap: below tablet width the app shell keeps the sidebar and results side by side instead of stacking them, so the results are cramped on a phone. This predates Phase 3 and is not fixed here.
