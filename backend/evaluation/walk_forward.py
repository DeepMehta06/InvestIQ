"""Walk-forward comparison of expected-return estimators.

For each rolling window the portfolio is fitted on a training period only and
then scored on the following test period it has never seen. This measures
out-of-sample behaviour, unlike the in-sample report card the API returns.
"""

from dataclasses import dataclass

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.optimization.estimators import RETURN_ESTIMATORS, estimate
from backend.optimization.markowitz import optimize


@dataclass(frozen=True)
class WalkForwardResult:
    """Out-of-sample summary for one estimator.

    Attributes:
        estimator: Estimator name.
        n_windows: Number of rolling windows evaluated.
        annual_return: Annualised mean of the stitched out-of-sample returns.
        annual_volatility: Annualised volatility of the stitched returns.
        sharpe: Out-of-sample Sharpe ratio against the risk-free rate.
        max_drawdown: Maximum drawdown of the stitched out-of-sample path.
        avg_max_weight: Mean of the largest single weight per window.
        failed_windows: Windows skipped because the optimizer was infeasible.
    """

    estimator: str
    n_windows: int
    annual_return: float
    annual_volatility: float
    sharpe: float
    max_drawdown: float
    avg_max_weight: float
    failed_windows: int


def run_walk_forward(
    returns: pd.DataFrame,
    estimator: str,
    objective: str = "max_sharpe",
    train_days: int = 504,
    test_days: int = 63,
    risk_free_rate: float | None = None,
) -> WalkForwardResult:
    """Evaluate one estimator with rolling train/test windows.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        estimator: Return estimator name.
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each portfolio.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate. Defaults to settings.

    Returns:
        Out-of-sample summary statistics.

    Raises:
        ValueError: If the history is too short for a single window.
    """
    rf = settings.risk_free_rate if risk_free_rate is None else risk_free_rate
    if len(returns) < train_days + test_days:
        raise ValueError("Not enough history for one train/test window.")

    stitched: list[np.ndarray] = []
    max_weights: list[float] = []
    failed = 0
    start = 0
    while start + train_days + test_days <= len(returns):
        train = returns.iloc[start : start + train_days]
        test = returns.iloc[start + train_days : start + train_days + test_days]
        start += test_days
        try:
            inputs = estimate(train, estimator)
            weights = optimize(inputs.mu, inputs.cov, objective, rf)
        except ValueError:
            failed += 1
            continue
        stitched.append(test.to_numpy() @ weights)
        max_weights.append(float(weights.max()))

    if not stitched:
        raise ValueError("Every window failed to optimise.")

    path = np.concatenate(stitched)
    days = settings.trading_days_per_year
    annual_return = float(path.mean() * days)
    annual_vol = float(path.std(ddof=1) * np.sqrt(days))
    wealth = np.cumprod(1.0 + path)
    peaks = np.maximum.accumulate(wealth)
    return WalkForwardResult(
        estimator=estimator,
        n_windows=len(stitched),
        annual_return=annual_return,
        annual_volatility=annual_vol,
        sharpe=(annual_return - rf) / annual_vol if annual_vol > 0 else 0.0,
        max_drawdown=float(np.min(wealth / peaks - 1.0)),
        avg_max_weight=float(np.mean(max_weights)),
        failed_windows=failed,
    )


def compare_estimators(
    returns: pd.DataFrame,
    objective: str = "max_sharpe",
    train_days: int = 504,
    test_days: int = 63,
    risk_free_rate: float | None = None,
) -> list[WalkForwardResult]:
    """Run the walk-forward evaluation for every supported estimator.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each portfolio.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate. Defaults to settings.

    Returns:
        One result per estimator, in the order of RETURN_ESTIMATORS.
    """
    return [
        run_walk_forward(
            returns, name, objective, train_days, test_days, risk_free_rate
        )
        for name in RETURN_ESTIMATORS
    ]
