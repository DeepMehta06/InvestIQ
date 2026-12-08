"""ML-enhanced optimizer inputs: forecast returns, blend them, hand off to Markowitz.

The forecaster predicts each stock's return over the next ``ml_horizon_days``.
Those forecasts are annualised linearly, matching how the historical estimators
annualise a daily mean, then blended with a cautious historical estimate:

    mu = (1 - blend) * mu_historical + blend * mu_ml

Markowitz amplifies errors in its expected-return inputs, so using raw ML
forecasts alone would tend to put nearly all the money in one stock. The blend
damps that. Covariance is estimated exactly as in the historical pipeline.

Trained forecasts are kept in a small in-memory cache keyed on the exact
returns data and the settings, because training takes several seconds.
"""

import hashlib
import threading
from collections import OrderedDict
from dataclasses import dataclass

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.core.logger import get_logger
from backend.ml.features import Dataset, build_dataset
from backend.ml.forecaster import ENSEMBLE, FOREST, RIDGE, Forecast, forecast
from backend.optimization.estimators import (
    Estimates,
    estimate_covariance,
    estimate_expected_returns,
)

logger = get_logger(__name__)

_cache: OrderedDict[str, tuple[Dataset, Forecast]] = OrderedDict()
_cache_lock = threading.Lock()


@dataclass(frozen=True)
class MLEstimates:
    """Optimizer inputs plus everything needed to explain the ML forecast.

    Attributes:
        estimates: Blended annualised expected returns and covariance.
        dataset: Training table and latest feature rows.
        forecast: Model forecasts, validation report and importances.
        historical_mu: Annualised historical component of the blend.
        ml_mu: Annualised ML forecast component of the blend.
        blend: Weight placed on the ML forecast, between 0 and 1.
    """

    estimates: Estimates
    dataset: Dataset
    forecast: Forecast
    historical_mu: np.ndarray
    ml_mu: np.ndarray
    blend: float


def annualisation_factor(horizon_days: int) -> float:
    """Scale factor turning a horizon return into a yearly figure.

    Args:
        horizon_days: Trading days the forecast looks ahead.

    Returns:
        Trading days per year divided by the horizon.
    """
    return settings.trading_days_per_year / horizon_days


def blend_returns(
    historical_mu: np.ndarray, ml_mu: np.ndarray, blend: float
) -> np.ndarray:
    """Mix historical and ML expected returns.

    Args:
        historical_mu: Annualised historical expected returns.
        ml_mu: Annualised ML expected returns.
        blend: Weight on the ML forecast, from 0 (historical only) to 1.

    Returns:
        The blended annualised expected-return vector.

    Raises:
        ValueError: If ``blend`` is outside [0, 1].
    """
    if not 0.0 <= blend <= 1.0:
        raise ValueError("ml_blend must be between 0 and 1.")
    return (1.0 - blend) * historical_mu + blend * ml_mu


def _cache_key(returns: pd.DataFrame) -> str:
    digest = hashlib.sha1()
    digest.update(np.ascontiguousarray(returns.to_numpy()).tobytes())
    digest.update("|".join(map(str, returns.columns)).encode())
    digest.update(str(returns.index[[0, -1]].tolist()).encode())
    digest.update(settings.model_dump_json().encode())
    return digest.hexdigest()


def _trained_forecast(returns: pd.DataFrame) -> tuple[Dataset, Forecast]:
    key = _cache_key(returns)
    with _cache_lock:
        if key in _cache:
            _cache.move_to_end(key)
            logger.info("ML forecast served from cache")
            return _cache[key]

    dataset = build_dataset(returns)
    result = forecast(dataset)

    with _cache_lock:
        _cache[key] = (dataset, result)
        while len(_cache) > settings.ml_cache_size:
            _cache.popitem(last=False)
    return dataset, result


def clear_cache() -> None:
    """Drop every cached forecast."""
    with _cache_lock:
        _cache.clear()


def ml_estimates(returns: pd.DataFrame, blend: float | None = None) -> MLEstimates:
    """Build optimizer inputs from blended ML and historical expected returns.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        blend: Weight on the ML forecast. Defaults to ``settings.ml_blend_weight``.

    Returns:
        Blended estimates with the forecast details needed for explanation.

    Raises:
        ValueError: If the history is too short or ``blend`` is out of range.
    """
    weight = settings.ml_blend_weight if blend is None else blend
    if not 0.0 <= weight <= 1.0:
        raise ValueError("ml_blend must be between 0 and 1.")

    dataset, result = _trained_forecast(returns)
    return estimates_from_forecast(returns, dataset, result, weight)


def estimates_from_forecast(
    returns: pd.DataFrame, dataset: Dataset, result: Forecast, blend: float
) -> MLEstimates:
    """Blend an already-trained forecast with the historical estimate.

    Args:
        returns: Daily simple returns the forecast was trained on.
        dataset: Training table and latest feature rows.
        result: Trained forecast for the same data.
        blend: Weight on the ML forecast, from 0 to 1.

    Returns:
        Blended estimates with the forecast details needed for explanation.

    Raises:
        ValueError: If ``blend`` is outside [0, 1].
    """
    factor = annualisation_factor(result.horizon)
    ml_mu = result.predictions.loc[list(returns.columns), ENSEMBLE].to_numpy() * factor

    historical_mu, intensity = estimate_expected_returns(
        returns, settings.ml_blend_base_estimator
    )
    mu = blend_returns(historical_mu, ml_mu, blend)
    estimates = Estimates(
        tickers=list(returns.columns),
        mu=mu,
        cov=estimate_covariance(returns),
        estimator=settings.ml_blend_base_estimator,
        shrinkage_intensity=intensity,
    )
    return MLEstimates(estimates, dataset, result, historical_mu, ml_mu, blend)


def _finite(value: float | None) -> float | None:
    return None if value is None or not np.isfinite(value) else float(value)


def ml_details(result: MLEstimates) -> dict:
    """Serialise the ML forecast into the API response shape.

    Args:
        result: Output of ``ml_estimates``.

    Returns:
        JSON-ready dict with per-stock forecasts and clues, the validation
        report card, model weights and feature importances.
    """
    fc = result.forecast
    report = fc.report
    factor = annualisation_factor(fc.horizon)
    tickers = result.estimates.tickers

    stocks = []
    for i, ticker in enumerate(tickers):
        row = fc.predictions.loc[ticker]
        stocks.append(
            {
                "ticker": ticker,
                "features": {
                    name: float(value)
                    for name, value in result.dataset.latest.loc[ticker].items()
                },
                "ridge": float(row[RIDGE]),
                "random_forest": float(row[FOREST]),
                "ensemble": float(row[ENSEMBLE]),
                "ml_annual_return": float(result.ml_mu[i]),
                "historical_annual_return": float(result.historical_mu[i]),
                "blended_annual_return": float(result.estimates.mu[i]),
            }
        )

    scores = {
        name: {
            "mse": float(score.mse),
            "r2_vs_naive": _finite(score.r2_vs_naive),
            "hit_rate": float(score.hit_rate),
            "rank_ic": _finite(score.rank_ic),
        }
        for name, score in report.scores.items()
    }
    return {
        "horizon_days": fc.horizon,
        "as_of": fc.as_of.date().isoformat(),
        "annualisation_factor": factor,
        "blend_weight": result.blend,
        "base_estimator": result.estimates.estimator,
        "model_weights": dict(report.weights),
        "stocks": stocks,
        "validation": {
            "n_folds": report.n_folds,
            "n_test_rows": report.n_test_rows,
            "test_start": report.test_start.date().isoformat(),
            "test_end": report.test_end.date().isoformat(),
            "scores": scores,
        },
        "importances": fc.importances,
    }
