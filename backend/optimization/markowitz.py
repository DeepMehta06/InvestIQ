"""Long-only, fully invested Markowitz optimizer solved with cvxpy.

Three objectives share one constraint set (weights >= 0, weights sum to 1):

- min_variance: minimise portfolio variance.
- target_return: minimise variance subject to a required expected return.
- max_sharpe: maximise (return - risk_free) / volatility, solved as a convex
  problem through the standard change of variables y = k * w.
"""

import cvxpy as cp
import numpy as np

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)

OBJECTIVES: tuple[str, ...] = ("max_sharpe", "min_variance", "target_return")
_OK_STATUSES = (cp.OPTIMAL, cp.OPTIMAL_INACCURATE)


def clean_weights(raw: np.ndarray) -> np.ndarray:
    weights = np.where(raw < settings.weight_epsilon, 0.0, raw)
    total = weights.sum()
    if total <= 0:
        raise ValueError("Optimizer returned an empty portfolio.")
    return weights / total


def _solve(problem: cp.Problem, what: str) -> None:
    problem.solve(solver=settings.solver)
    if problem.status not in _OK_STATUSES:
        raise ValueError(f"Could not solve {what}: solver status '{problem.status}'.")


def min_variance(cov: np.ndarray) -> np.ndarray:
    """Find the minimum-variance long-only portfolio.

    Args:
        cov: Annualised covariance matrix, shape (n, n).

    Returns:
        Weight vector of shape (n,) summing to 1.

    Raises:
        ValueError: If the solver fails.
    """
    n = cov.shape[0]
    w = cp.Variable(n)
    problem = cp.Problem(
        cp.Minimize(cp.quad_form(w, cp.psd_wrap(cov))), [cp.sum(w) == 1, w >= 0]
    )
    _solve(problem, "minimum variance")
    return clean_weights(w.value)


def target_return_portfolio(
    mu: np.ndarray, cov: np.ndarray, target_return: float
) -> np.ndarray:
    """Find the minimum-variance portfolio that achieves a required return.

    Args:
        mu: Annualised expected returns, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).
        target_return: Required annualised expected return as a decimal.

    Returns:
        Weight vector of shape (n,) summing to 1.

    Raises:
        ValueError: If the target lies outside the achievable return range.
    """
    low, high = float(mu.min()), float(mu.max())
    if not low - 1e-9 <= target_return <= high + 1e-9:
        raise ValueError(
            f"Target return {target_return:.2%} is not achievable. "
            f"Choose a value between {low:.2%} and {high:.2%}."
        )
    n = cov.shape[0]
    w = cp.Variable(n)
    problem = cp.Problem(
        cp.Minimize(cp.quad_form(w, cp.psd_wrap(cov))),
        [cp.sum(w) == 1, w >= 0, mu @ w == target_return],
    )
    _solve(problem, "target return portfolio")
    return clean_weights(w.value)


def max_sharpe(mu: np.ndarray, cov: np.ndarray, risk_free_rate: float) -> np.ndarray:
    """Find the long-only portfolio with the highest Sharpe ratio.

    Args:
        mu: Annualised expected returns, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).
        risk_free_rate: Annual risk-free rate as a decimal.

    Returns:
        Weight vector of shape (n,) summing to 1.

    Raises:
        ValueError: If no asset beats the risk-free rate, so Sharpe is undefined.
    """
    excess = mu - risk_free_rate
    if not np.any(excess > 0):
        raise ValueError(
            "No asset has an expected return above the risk-free rate, "
            "so a maximum Sharpe portfolio is undefined. "
            "Try a different date range or estimator."
        )
    n = cov.shape[0]
    y = cp.Variable(n)
    problem = cp.Problem(
        cp.Minimize(cp.quad_form(y, cp.psd_wrap(cov))),
        [excess @ y == 1, y >= 0],
    )
    _solve(problem, "maximum Sharpe portfolio")
    return clean_weights(y.value)


def optimize(
    mu: np.ndarray,
    cov: np.ndarray,
    objective: str,
    risk_free_rate: float,
    target_return: float | None = None,
) -> np.ndarray:
    """Dispatch to the optimizer for the requested objective.

    Args:
        mu: Annualised expected returns, shape (n,).
        cov: Annualised covariance matrix, shape (n, n).
        objective: One of max_sharpe, min_variance or target_return.
        risk_free_rate: Annual risk-free rate as a decimal.
        target_return: Required return, needed for the target_return objective.

    Returns:
        Weight vector of shape (n,) summing to 1.

    Raises:
        ValueError: If the objective is unknown or its inputs are missing.
    """
    if objective == "min_variance":
        return min_variance(cov)
    if objective == "max_sharpe":
        return max_sharpe(mu, cov, risk_free_rate)
    if objective == "target_return":
        if target_return is None:
            raise ValueError(
                "target_return is required for the target_return objective."
            )
        return target_return_portfolio(mu, cov, target_return)
    raise ValueError(
        f"objective must be one of: {', '.join(OBJECTIVES)}. Got: {objective}"
    )
