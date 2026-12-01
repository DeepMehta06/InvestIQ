"""Portfolio risk metrics.

Model-based figures (expected return, volatility, Sharpe) use the estimator
outputs the optimizer saw. Path-based figures (Sortino, drawdown, VaR, CVaR)
use the in-sample daily return series of the fixed-weight portfolio, i.e. the
weights are held constant and rebalanced daily. All path-based figures are
in-sample and therefore optimistic.
"""

import numpy as np
import pandas as pd
from scipy.stats import norm

from backend.core.config import settings


def portfolio_daily_returns(returns: pd.DataFrame, weights: np.ndarray) -> np.ndarray:
    """Compute the daily return series of a constant-weight portfolio.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        weights: Weight vector, shape (n_assets,).

    Returns:
        Array of daily portfolio returns, shape (days,).
    """
    return returns.to_numpy() @ weights


def max_drawdown(daily_returns: np.ndarray) -> float:
    """Compute the maximum peak-to-trough decline of the cumulative return.

    Args:
        daily_returns: Daily portfolio returns.

    Returns:
        Maximum drawdown as a non-positive decimal.
    """
    wealth = np.cumprod(1.0 + daily_returns)
    peaks = np.maximum.accumulate(np.concatenate(([1.0], wealth)))[1:]
    return float(np.min(wealth / peaks - 1.0))


def sortino_ratio(daily_returns: np.ndarray, risk_free_rate: float) -> float:
    """Compute the annualised Sortino ratio against the risk-free rate.

    Args:
        daily_returns: Daily portfolio returns.
        risk_free_rate: Annual risk-free rate as a decimal.

    Returns:
        Sortino ratio, or 0.0 when there is no downside deviation.
    """
    days = settings.trading_days_per_year
    daily_target = risk_free_rate / days
    shortfall = np.minimum(daily_returns - daily_target, 0.0)
    downside = float(np.sqrt(np.mean(shortfall**2)) * np.sqrt(days))
    if downside == 0:
        return 0.0
    return float((daily_returns.mean() * days - risk_free_rate) / downside)


def historical_var_cvar(
    daily_returns: np.ndarray, confidence: float | None = None
) -> tuple[float, float]:
    """Compute historical VaR and CVaR (expected shortfall) of daily returns.

    Args:
        daily_returns: Daily portfolio returns.
        confidence: Confidence level, e.g. 0.95. Defaults to settings.

    Returns:
        Tuple of (VaR, CVaR) as non-positive daily decimals.
    """
    confidence = confidence or settings.var_confidence
    var = float(np.percentile(daily_returns, (1 - confidence) * 100))
    tail = daily_returns[daily_returns <= var]
    return var, float(tail.mean()) if tail.size else var


def parametric_var(daily_returns: np.ndarray, confidence: float | None = None) -> float:
    """Compute normal-distribution VaR of daily returns.

    Args:
        daily_returns: Daily portfolio returns.
        confidence: Confidence level, e.g. 0.95. Defaults to settings.

    Returns:
        Parametric VaR as a daily decimal.
    """
    confidence = confidence or settings.var_confidence
    z = norm.ppf(1 - confidence)
    return float(daily_returns.mean() + z * daily_returns.std(ddof=1))


def compute_risk_metrics(
    returns: pd.DataFrame,
    weights: np.ndarray,
    mu: np.ndarray,
    cov: np.ndarray,
    risk_free_rate: float,
) -> dict[str, float]:
    """Compute the full risk report for a portfolio.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        weights: Weight vector, shape (n_assets,).
        mu: Annualised expected returns used by the optimizer.
        cov: Annualised covariance matrix used by the optimizer.
        risk_free_rate: Annual risk-free rate as a decimal.

    Returns:
        Dict matching the API contract's metrics object.
    """
    daily = portfolio_daily_returns(returns, weights)
    expected = float(weights @ mu)
    volatility = float(np.sqrt(weights @ cov @ weights))
    sharpe = (expected - risk_free_rate) / volatility if volatility > 0 else 0.0
    var, cvar = historical_var_cvar(daily)
    return {
        "expected_return": expected,
        "volatility": volatility,
        "sharpe_ratio": float(sharpe),
        "sortino_ratio": sortino_ratio(daily, risk_free_rate),
        "max_drawdown": max_drawdown(daily),
        "var_95": var,
        "cvar_95": cvar,
        "var_95_parametric": parametric_var(daily),
    }


def drawdown_window(daily_returns: np.ndarray, dates: pd.Index) -> tuple[str, str]:
    """Locate the peak and trough dates of the maximum drawdown.

    Args:
        daily_returns: Daily portfolio returns.
        dates: Dates aligned with the returns.

    Returns:
        Tuple of ISO dates (peak, trough) bounding the worst fall.
    """
    wealth = np.cumprod(1.0 + daily_returns)
    peaks = np.maximum.accumulate(wealth)
    trough = int(np.argmin(wealth / peaks - 1.0))
    peak = int(np.argmax(wealth[: trough + 1]))
    return dates[peak].date().isoformat(), dates[trough].date().isoformat()


def calculation_details(
    returns: pd.DataFrame,
    weights: np.ndarray,
    mu: np.ndarray,
    cov: np.ndarray,
    risk_free_rate: float,
) -> dict:
    """Collect the ingredients needed to show how each metric was calculated.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        weights: Weight vector, shape (n_assets,).
        mu: Annualised expected returns used by the optimizer.
        cov: Annualised covariance matrix used by the optimizer.
        risk_free_rate: Annual risk-free rate as a decimal.

    Returns:
        Dict with the data window, per-asset inputs, drawdown dates and
        daily-return extremes of the portfolio.
    """
    daily = portfolio_daily_returns(returns, weights)
    var, _ = historical_var_cvar(daily)
    peak_date, trough_date = drawdown_window(daily, returns.index)
    volatilities = np.sqrt(np.diag(cov))
    return {
        "risk_free_rate": risk_free_rate,
        "trading_days_per_year": settings.trading_days_per_year,
        "var_confidence": settings.var_confidence,
        "trading_days": int(len(returns)),
        "period": {
            "start": returns.index[0].date().isoformat(),
            "end": returns.index[-1].date().isoformat(),
        },
        "assets": [
            {
                "ticker": ticker,
                "weight": float(w),
                "expected_return": float(m),
                "volatility": float(v),
            }
            for ticker, w, m, v in zip(returns.columns, weights, mu, volatilities)
        ],
        "max_drawdown_peak_date": peak_date,
        "max_drawdown_trough_date": trough_date,
        "worst_day": float(daily.min()),
        "best_day": float(daily.max()),
        "days_beyond_var": int(np.sum(daily <= var)),
    }
