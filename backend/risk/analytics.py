"""Chart-ready analytics for an optimized portfolio.

Everything here is computed on the same history the weights were fitted on, so
it is in-sample and optimistic; the payload says so in ``sample``. The
equal-weight series uses the identical window, so the comparison is like for
like but still in-sample.
"""

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.risk.metrics import historical_var_cvar, portfolio_daily_returns


def downsample_index(n: int, max_points: int) -> np.ndarray:
    """Pick at most ``max_points`` evenly spaced positions, always keeping the last.

    Args:
        n: Length of the series.
        max_points: Upper bound on the number of positions.

    Returns:
        Sorted integer positions into the series.
    """
    if n <= max_points:
        return np.arange(n)
    positions = np.linspace(0, n - 1, max_points).round().astype(int)
    return np.unique(positions)


def wealth_and_drawdown(daily: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Growth of 1 and the running drawdown of a daily return series.

    Args:
        daily: Daily simple returns.

    Returns:
        Tuple of (wealth, drawdown), both shaped like ``daily``.
    """
    wealth = np.cumprod(1.0 + daily)
    peaks = np.maximum.accumulate(np.concatenate(([1.0], wealth)))[1:]
    return wealth, wealth / peaks - 1.0


def rolling_volatility(daily: np.ndarray, window: int) -> np.ndarray:
    """Annualised rolling standard deviation, NaN until the window fills.

    Args:
        daily: Daily simple returns.
        window: Window length in trading days.

    Returns:
        Array shaped like ``daily``.
    """
    days = settings.trading_days_per_year
    series = pd.Series(daily).rolling(window).std(ddof=1) * np.sqrt(days)
    return series.to_numpy()


def risk_contributions(weights: np.ndarray, cov: np.ndarray) -> np.ndarray:
    """Euler decomposition of portfolio volatility.

    Each asset's contribution is ``w_i (Σw)_i / σ_p``; contributions sum to σ_p.

    Args:
        weights: Weight vector, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).

    Returns:
        Contribution of each asset to annualised volatility, shape (n,).
    """
    sigma = float(np.sqrt(weights @ cov @ weights))
    if sigma <= 0:
        return np.zeros_like(weights)
    return weights * (cov @ weights) / sigma


def correlation_from_cov(cov: np.ndarray) -> np.ndarray:
    """Convert a covariance matrix into a correlation matrix."""
    std = np.sqrt(np.clip(np.diag(cov), 1e-18, None))
    corr = cov / np.outer(std, std)
    np.fill_diagonal(corr, 1.0)
    return np.clip(corr, -1.0, 1.0)


def _rounded(values: np.ndarray, digits: int = 6) -> list[float | None]:
    return [None if not np.isfinite(v) else round(float(v), digits) for v in values]


def build_analytics(
    returns: pd.DataFrame, weights: np.ndarray, cov: np.ndarray
) -> dict:
    """Assemble the in-sample chart payload for one optimized portfolio.

    Args:
        returns: Daily simple returns the portfolio was fitted on.
        weights: Optimal weights in column order.
        cov: Annualised covariance matrix the optimizer used.

    Returns:
        Dict with correlation and covariance matrices, risk contributions,
        downsampled wealth, drawdown and rolling-volatility series for the
        portfolio and an equal-weight basket, and a daily-return histogram
        with the VaR and CVaR thresholds.
    """
    tickers = list(returns.columns)
    n = len(tickers)
    daily = portfolio_daily_returns(returns, weights)
    equal = portfolio_daily_returns(returns, np.full(n, 1.0 / n))
    wealth, drawdown = wealth_and_drawdown(daily)
    eq_wealth, eq_drawdown = wealth_and_drawdown(equal)
    window = settings.rolling_window_days
    roll = rolling_volatility(daily, window)
    eq_roll = rolling_volatility(equal, window)

    keep = downsample_index(len(daily), settings.series_max_points)
    dates = [d.date().isoformat() for d in returns.index[keep]]

    var, cvar = historical_var_cvar(daily)
    counts, edges = np.histogram(daily, bins=settings.histogram_bins)

    contributions = risk_contributions(weights, cov)
    sigma = float(np.sqrt(weights @ cov @ weights))

    return {
        "sample": "in_sample",
        "tickers": tickers,
        "correlation": [_rounded(row, 4) for row in correlation_from_cov(cov)],
        "covariance": [_rounded(row, 6) for row in cov],
        "risk_contributions": [
            {
                "ticker": t,
                "weight": round(float(w), 6),
                "contribution": round(float(c), 6),
                "share": round(float(c / sigma), 6) if sigma > 0 else 0.0,
            }
            for t, w, c in zip(tickers, weights, contributions)
        ],
        "series": {
            "dates": dates,
            "portfolio_wealth": _rounded(wealth[keep]),
            "portfolio_drawdown": _rounded(drawdown[keep]),
            "portfolio_rolling_vol": _rounded(roll[keep]),
            "equal_weight_wealth": _rounded(eq_wealth[keep]),
            "equal_weight_drawdown": _rounded(eq_drawdown[keep]),
            "equal_weight_rolling_vol": _rounded(eq_roll[keep]),
            "rolling_window_days": window,
        },
        "histogram": {
            "edges": _rounded(edges),
            "counts": [int(c) for c in counts],
            "var_95": round(var, 6),
            "cvar_95": round(cvar, 6),
        },
    }
