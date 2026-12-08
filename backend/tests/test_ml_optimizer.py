import json

import numpy as np
import pytest

from backend.api.models import OptimizeRequest
from backend.core.config import settings
from backend.ml.forecaster import ENSEMBLE, FOREST, RIDGE
from backend.optimization import ml_optimizer, pipeline
from backend.optimization.ml_optimizer import (
    annualisation_factor,
    blend_returns,
    clear_cache,
    ml_details,
    ml_estimates,
)

ASSETS = ["AAA", "BBB", "CCC", "DDD"]


def test_blend_returns_interpolates():
    """Blend 0 keeps historical, 1 keeps ML, and 0.5 is the midpoint."""
    historical = np.array([0.10, 0.20])
    ml = np.array([0.30, -0.10])
    assert np.allclose(blend_returns(historical, ml, 0.0), historical)
    assert np.allclose(blend_returns(historical, ml, 1.0), ml)
    assert np.allclose(blend_returns(historical, ml, 0.5), [0.20, 0.05])


@pytest.mark.parametrize("blend", [-0.1, 1.1])
def test_blend_returns_rejects_out_of_range(blend):
    """A blend outside 0 to 1 is refused."""
    with pytest.raises(ValueError, match="between 0 and 1"):
        blend_returns(np.zeros(2), np.zeros(2), blend)


def test_annualisation_factor_matches_settings():
    """The factor is trading days per year over the horizon."""
    assert annualisation_factor(21) == pytest.approx(252 / 21)


def test_ml_mu_is_annualised_ensemble_forecast(long_returns):
    """The ML component equals the ensemble horizon forecast times the factor."""
    result = ml_estimates(long_returns, 1.0)
    factor = annualisation_factor(result.forecast.horizon)
    expected = result.forecast.predictions.loc[ASSETS, ENSEMBLE].to_numpy() * factor
    assert np.allclose(result.ml_mu, expected)
    assert np.allclose(result.estimates.mu, result.ml_mu)


def test_blend_weight_controls_expected_returns(long_returns):
    """Blend 0 reproduces the historical mu, and 0.5 sits halfway."""
    historical_only = ml_estimates(long_returns, 0.0)
    half = ml_estimates(long_returns, 0.5)
    assert np.allclose(historical_only.estimates.mu, historical_only.historical_mu)
    assert np.allclose(half.estimates.mu, 0.5 * half.historical_mu + 0.5 * half.ml_mu)
    assert half.estimates.estimator == settings.ml_blend_base_estimator


def test_default_blend_comes_from_settings(long_returns):
    """Omitting the blend uses the configured default."""
    assert ml_estimates(long_returns).blend == settings.ml_blend_weight


def test_covariance_is_symmetric_positive_definite(long_returns):
    """Covariance handed to the optimizer is a valid risk matrix."""
    cov = ml_estimates(long_returns).estimates.cov
    assert np.allclose(cov, cov.T)
    assert np.all(np.linalg.eigvalsh(cov) > 0)


def test_forecast_is_cached_per_data_and_settings(long_returns, monkeypatch):
    """Identical data trains once, while different data trains again."""
    calls = []
    real = ml_optimizer.forecast

    def counting(dataset):
        calls.append(1)
        return real(dataset)

    monkeypatch.setattr(ml_optimizer, "forecast", counting)
    clear_cache()
    ml_estimates(long_returns, 0.3)
    ml_estimates(long_returns, 0.7)
    assert len(calls) == 1
    ml_estimates(long_returns.iloc[:-5])
    assert len(calls) == 2
    clear_cache()


def test_invalid_blend_fails_before_training(long_returns, monkeypatch):
    """A bad blend is rejected without paying for model training."""

    def forbidden(dataset):
        raise AssertionError("training should not run")

    monkeypatch.setattr(ml_optimizer, "forecast", forbidden)
    clear_cache()
    with pytest.raises(ValueError, match="between 0 and 1"):
        ml_estimates(long_returns, 2.0)


def test_short_history_gives_plain_error(synthetic_returns):
    """Too few days for the ML strategy raises an explanatory error."""
    with pytest.raises(ValueError, match="needs at least"):
        ml_estimates(synthetic_returns)


def test_ml_details_is_complete_and_json_safe(long_returns):
    """The explanation block serialises to JSON and covers every stock."""
    details = ml_details(ml_estimates(long_returns, 0.5))
    json.dumps(details, allow_nan=False)
    assert details["horizon_days"] == settings.ml_horizon_days
    assert details["blend_weight"] == 0.5
    assert [s["ticker"] for s in details["stocks"]] == ASSETS
    assert sum(details["model_weights"].values()) == pytest.approx(1.0)
    assert set(details["validation"]["scores"]) == {RIDGE, FOREST, ENSEMBLE, "naive"}
    assert set(details["importances"]) == {RIDGE, FOREST}
    stock = details["stocks"][0]
    assert stock["blended_annual_return"] == pytest.approx(
        0.5 * stock["historical_annual_return"] + 0.5 * stock["ml_annual_return"]
    )
    assert stock["ml_annual_return"] == pytest.approx(
        stock["ensemble"] * details["annualisation_factor"]
    )


def test_pipeline_ml_method_end_to_end(long_prices, monkeypatch):
    """The ml method returns a full portfolio and the explanation block."""
    monkeypatch.setattr(pipeline, "fetch_prices", lambda *a, **k: long_prices)
    request = OptimizeRequest(
        assets=ASSETS,
        start_date="2018-01-01",
        end_date="2023-12-31",
        method="ml",
        objective="max_sharpe",
        ml_blend=0.25,
    )
    data = pipeline.run_pipeline(request)
    assert sum(data["weights"].values()) == pytest.approx(1.0, abs=1e-4)
    assert min(data["weights"].values()) >= 0
    assert len(data["frontier"]) > 100
    assert data["method"] == "ml"
    assert data["return_estimator"] == settings.ml_blend_base_estimator
    assert data["ml_details"]["blend_weight"] == 0.25
