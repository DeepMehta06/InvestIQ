"""Efficient frontier generation.

Sweeps required returns from the minimum-variance portfolio's return up to the
highest single-asset return, solving a minimum-variance problem at each step.
Starting at the minimum-variance return keeps only the efficient branch.
"""

import cvxpy as cp
import numpy as np

from backend.core.config import settings
from backend.core.logger import get_logger
from backend.optimization.markowitz import clean_weights, min_variance

logger = get_logger(__name__)


def portfolio_point(
    weights: np.ndarray,
    mu: np.ndarray,
    cov: np.ndarray,
    tickers: list[str],
    risk_free_rate: float,
) -> dict:
    """Describe a portfolio as a frontier point.

    Args:
        weights: Weight vector, shape (n,).
        mu: Annualised expected returns, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).
        tickers: Asset symbols in weight order.
        risk_free_rate: Annual risk-free rate as a decimal.

    Returns:
        Dict with volatility, expected_return, sharpe and a weights mapping.
    """
    expected = float(weights @ mu)
    volatility = float(np.sqrt(weights @ cov @ weights))
    sharpe = (expected - risk_free_rate) / volatility if volatility > 0 else 0.0
    return {
        "volatility": volatility,
        "expected_return": expected,
        "sharpe": sharpe,
        "weights": {t: round(float(w), 6) for t, w in zip(tickers, weights)},
    }


def generate_frontier(
    mu: np.ndarray,
    cov: np.ndarray,
    tickers: list[str],
    risk_free_rate: float,
    n_points: int | None = None,
) -> list[dict]:
    """Generate the efficient frontier as a list of portfolio points.

    The target return is a cvxpy Parameter, so the problem is compiled once and
    re-solved for every point.

    Args:
        mu: Annualised expected returns, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).
        tickers: Asset symbols in column order.
        risk_free_rate: Annual risk-free rate as a decimal.
        n_points: Number of frontier points. Defaults to settings.

    Returns:
        Points ordered by increasing expected return and volatility.
    """
    n_points = n_points or settings.frontier_points
    base = min_variance(cov)
    low, high = float(base @ mu), float(mu.max())
    if high - low < 1e-9 or n_points < 2:
        return [portfolio_point(base, mu, cov, tickers, risk_free_rate)]

    n = cov.shape[0]
    w = cp.Variable(n)
    target = cp.Parameter()
    problem = cp.Problem(
        cp.Minimize(cp.quad_form(w, cp.psd_wrap(cov))),
        [cp.sum(w) == 1, w >= 0, mu @ w == target],
    )

    points = []
    for level in np.linspace(low, high, n_points):
        target.value = float(level)
        problem.solve(solver=settings.solver)
        if problem.status not in (cp.OPTIMAL, cp.OPTIMAL_INACCURATE):
            logger.warning("Skipping frontier level %.4f: %s", level, problem.status)
            continue
        points.append(
            portfolio_point(clean_weights(w.value), mu, cov, tickers, risk_free_rate)
        )
    logger.info("Generated %d frontier points", len(points))
    return points
