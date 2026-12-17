"""Chart-ready walk-forward backtest for the API.

Every strategy is fitted on a training window only and held over the next,
unseen test window; the stitched test returns are genuinely out of sample.
No transaction costs are charged. Turnover is reported at each rebalance so the
cost a real investor would pay can be judged, but it is not deducted.
"""

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.evaluation.walk_forward import (
    ALL_STRATEGIES,
    EQUAL_WEIGHT,
    RETURN_ESTIMATORS,
    _Accumulator,
    _summarise,
    run_strategies,
)
from backend.risk.analytics import downsample_index, wealth_and_drawdown


def _turnover(weights: list[np.ndarray | None]) -> list[float | None]:
    """One-way turnover at each rebalance: half the sum of absolute weight changes."""
    out: list[float | None] = []
    previous: np.ndarray | None = None
    for w in weights:
        if w is None:
            out.append(None)
            continue
        out.append(None if previous is None else float(np.abs(w - previous).sum() / 2))
        previous = w
    return out


def _rolling(path: np.ndarray, window: int, rf: float) -> tuple[np.ndarray, np.ndarray]:
    days = settings.trading_days_per_year
    series = pd.Series(path)
    vol = series.rolling(window).std(ddof=1) * np.sqrt(days)
    mean = series.rolling(window).mean() * days
    sharpe = (mean - rf) / vol.replace(0, np.nan)
    return vol.to_numpy(), sharpe.to_numpy()


def _clean(values: np.ndarray, digits: int = 6) -> list[float | None]:
    return [None if not np.isfinite(v) else round(float(v), digits) for v in values]


def _strategy_payload(
    name: str, acc: _Accumulator, rf: float, tickers: list[str]
) -> dict:
    summary = _summarise(name, acc, rf)
    path = np.concatenate(acc.stitched)
    dates = pd.Index(np.concatenate([d.to_numpy() for d in acc.dates]))
    wealth, drawdown = wealth_and_drawdown(path)
    vol, sharpe = _rolling(path, settings.rolling_window_days, rf)
    keep = downsample_index(len(path), settings.series_max_points)

    periods = []
    turnover = _turnover(acc.weights)
    held = iter(zip(acc.stitched, acc.dates))
    for w, t in zip(acc.weights, turnover):
        if w is None:
            continue
        window_returns, window_dates = next(held)
        periods.append(
            {
                "start": pd.Timestamp(window_dates[0]).date().isoformat(),
                "end": pd.Timestamp(window_dates[-1]).date().isoformat(),
                "return": round(float(np.prod(1.0 + window_returns) - 1.0), 6),
                "turnover": None if t is None else round(t, 6),
                "weights": {tk: round(float(x), 6) for tk, x in zip(tickers, w)},
            }
        )
    turnovers = [p["turnover"] for p in periods if p["turnover"] is not None]

    return {
        "strategy": name,
        "summary": {
            "n_windows": summary.n_windows,
            "failed_windows": summary.failed_windows,
            "annual_return": round(summary.annual_return, 6),
            "annual_volatility": round(summary.annual_volatility, 6),
            "sharpe": round(summary.sharpe, 6),
            "max_drawdown": round(summary.max_drawdown, 6),
            "avg_max_weight": round(summary.avg_max_weight, 6),
            "total_return": round(float(wealth[-1] - 1.0), 6),
            "avg_turnover": round(float(np.mean(turnovers)), 6) if turnovers else None,
        },
        "series": {
            "dates": [pd.Timestamp(d).date().isoformat() for d in dates[keep]],
            "wealth": _clean(wealth[keep]),
            "drawdown": _clean(drawdown[keep]),
            "rolling_vol": _clean(vol[keep]),
            "rolling_sharpe": _clean(sharpe[keep], 4),
        },
        "periods": periods,
    }


def run_backtest(
    returns: pd.DataFrame,
    objective: str,
    train_days: int,
    test_days: int,
    risk_free_rate: float,
    include_ml: bool,
) -> dict:
    """Run the walk-forward comparison and shape it for charts.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        objective: max_sharpe or min_variance.
        train_days: Trading days used to fit each window.
        test_days: Trading days each portfolio is held.
        risk_free_rate: Annual risk-free rate.
        include_ml: Add the blended and raw ML strategies (slow).

    Returns:
        Dict with the window plan and one payload per strategy.

    Raises:
        ValueError: If the history is too short or every window fails.
    """
    accs = run_strategies(
        returns, objective, train_days, test_days, risk_free_rate, include_ml
    )
    names = ALL_STRATEGIES if include_ml else (*RETURN_ESTIMATORS, EQUAL_WEIGHT)
    tickers = list(returns.columns)
    strategies = []
    for name in names:
        if not accs[name].stitched:
            strategies.append({"strategy": name, "error": "Every window failed."})
            continue
        strategies.append(_strategy_payload(name, accs[name], risk_free_rate, tickers))
    n_windows = (len(returns) - train_days) // test_days
    return {
        "sample": "out_of_sample",
        "objective": objective,
        "train_days": train_days,
        "test_days": test_days,
        "n_windows": n_windows,
        "first_test_date": returns.index[train_days].date().isoformat(),
        "last_test_date": returns.index[train_days + n_windows * test_days - 1]
        .date()
        .isoformat(),
        "transaction_costs": None,
        "strategies": strategies,
    }
