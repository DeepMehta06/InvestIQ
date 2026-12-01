"""Statistical estimators that turn a returns history into the optimizer inputs.

Produces an annualised covariance matrix (Ledoit-Wolf shrinkage) and an annualised
expected-return vector using one of three selectable estimators:

- ``sample``: plain historical mean.
- ``ewma``: exponentially weighted mean, recent days count more.
- ``shrinkage``: James-Stein style shrinkage of the sample means toward the
  minimum-variance grand mean, damping extreme values driven by noise.
"""

from dataclasses import dataclass
from typing import Literal

import numpy as np
import pandas as pd
from sklearn.covariance import LedoitWolf

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)

ReturnEstimator = Literal["sample", "ewma", "shrinkage"]
RETURN_ESTIMATORS: tuple[str, ...] = ("sample", "ewma", "shrinkage")


@dataclass(frozen=True)
class Estimates:
    """Annualised model inputs for the optimizer.

    Attributes:
        tickers: Asset symbols in the column order of ``mu`` and ``cov``.
        mu: Annualised expected returns, shape (n_assets,).
        cov: Annualised covariance matrix, shape (n_assets, n_assets).
        estimator: Name of the return estimator used.
        shrinkage_intensity: Fraction pulled toward the grand mean for the
            ``shrinkage`` estimator, otherwise None.
    """

    tickers: list[str]
    mu: np.ndarray
    cov: np.ndarray
    estimator: str
    shrinkage_intensity: float | None = None


def estimate_covariance(returns: pd.DataFrame) -> np.ndarray:
    """Estimate the annualised covariance matrix with Ledoit-Wolf shrinkage.

    Args:
        returns: Daily simple returns, shape (days, n_assets).

    Returns:
        Symmetric positive-definite annualised covariance matrix.
    """
    daily = LedoitWolf().fit(returns.to_numpy()).covariance_
    return _symmetrise(daily * settings.trading_days_per_year)


def _sample_mean(returns: np.ndarray) -> np.ndarray:
    return returns.mean(axis=0)


def _ewma_mean(returns: np.ndarray, halflife_days: int) -> np.ndarray:
    n_days = returns.shape[0]
    age = np.arange(n_days - 1, -1, -1)
    weights = 0.5 ** (age / halflife_days)
    weights /= weights.sum()
    return weights @ returns


def _shrunk_mean(
    returns: np.ndarray, daily_cov: np.ndarray
) -> tuple[np.ndarray, float]:
    n_days, n_assets = returns.shape
    sample_mu = returns.mean(axis=0)
    inv_cov = np.linalg.inv(daily_cov)
    ones = np.ones(n_assets)
    grand_mean = (ones @ inv_cov @ sample_mu) / (ones @ inv_cov @ ones)
    gap = sample_mu - grand_mean * ones
    distance = float(gap @ inv_cov @ gap)
    intensity = (n_assets + 2) / ((n_assets + 2) + n_days * distance)
    intensity = float(min(1.0, max(0.0, intensity)))
    return (1 - intensity) * sample_mu + intensity * grand_mean * ones, intensity


def estimate_expected_returns(
    returns: pd.DataFrame,
    estimator: ReturnEstimator = "sample",
    halflife_days: int | None = None,
) -> tuple[np.ndarray, float | None]:
    """Estimate the annualised expected-return vector.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        estimator: One of ``sample``, ``ewma`` or ``shrinkage``.
        halflife_days: EWMA half-life in trading days. Defaults to settings.

    Returns:
        Tuple of the annualised expected returns and the shrinkage intensity
        (None unless the ``shrinkage`` estimator is used).

    Raises:
        ValueError: If the estimator name is unknown.
    """
    values = returns.to_numpy()
    annual = settings.trading_days_per_year
    if estimator == "sample":
        return _sample_mean(values) * annual, None
    if estimator == "ewma":
        halflife = halflife_days or settings.ewma_halflife_days
        return _ewma_mean(values, halflife) * annual, None
    if estimator == "shrinkage":
        daily_cov = LedoitWolf().fit(values).covariance_
        mu, intensity = _shrunk_mean(values, daily_cov)
        return mu * annual, intensity
    raise ValueError(
        f"return_estimator must be one of: {', '.join(RETURN_ESTIMATORS)}. "
        f"Got: {estimator}"
    )


def estimate(
    returns: pd.DataFrame,
    estimator: ReturnEstimator = "sample",
    halflife_days: int | None = None,
) -> Estimates:
    """Build the full set of optimizer inputs from a returns history.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        estimator: Return estimator name.
        halflife_days: EWMA half-life in trading days.

    Returns:
        Estimates holding annualised expected returns and covariance.
    """
    mu, intensity = estimate_expected_returns(returns, estimator, halflife_days)
    cov = estimate_covariance(returns)
    logger.info("Estimated inputs with %s estimator for %d assets", estimator, len(mu))
    return Estimates(list(returns.columns), mu, cov, estimator, intensity)


def _symmetrise(matrix: np.ndarray) -> np.ndarray:
    return (matrix + matrix.T) / 2
