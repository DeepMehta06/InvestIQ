import numpy as np
import pandas as pd
import pytest

from backend.optimization.estimators import (
    estimate,
    estimate_covariance,
    estimate_expected_returns,
)


def test_sample_mean_is_annualised_mean(synthetic_returns):
    """Sample estimator equals the daily mean times 252."""
    mu, intensity = estimate_expected_returns(synthetic_returns, "sample")
    assert np.allclose(mu, synthetic_returns.mean().to_numpy() * 252)
    assert intensity is None


def test_ewma_weights_recent_days_more(synthetic_returns):
    """A late upward shift raises the EWMA mean above the sample mean."""
    shifted = synthetic_returns.copy()
    shifted.iloc[-100:] += 0.002
    sample, _ = estimate_expected_returns(shifted, "sample")
    ewma, _ = estimate_expected_returns(shifted, "ewma", halflife_days=30)
    assert np.all(ewma > sample)


def test_ewma_on_constant_returns_equals_constant():
    """EWMA of a constant series returns that constant."""
    frame = pd.DataFrame({"A": [0.001] * 50, "B": [0.002] * 50})
    mu, _ = estimate_expected_returns(frame, "ewma", halflife_days=10)
    assert np.allclose(mu, np.array([0.001, 0.002]) * 252)


def test_shrinkage_reduces_dispersion(synthetic_returns):
    """Shrinkage pulls the means toward each other and reports its strength."""
    sample, _ = estimate_expected_returns(synthetic_returns, "sample")
    shrunk, intensity = estimate_expected_returns(synthetic_returns, "shrinkage")
    assert 0.0 <= intensity <= 1.0
    assert shrunk.std() <= sample.std() + 1e-12


def test_unknown_estimator_raises(synthetic_returns):
    """Unknown estimator names are rejected."""
    with pytest.raises(ValueError):
        estimate_expected_returns(synthetic_returns, "median")


def test_covariance_is_symmetric_positive_definite(synthetic_returns):
    """Ledoit-Wolf covariance must be symmetric with positive eigenvalues."""
    cov = estimate_covariance(synthetic_returns)
    assert cov.shape == (4, 4)
    assert np.allclose(cov, cov.T)
    assert np.all(np.linalg.eigvalsh(cov) > 0)


def test_covariance_is_annualised(synthetic_returns):
    """Diagonal variances are close to the annualised sample variances."""
    cov = estimate_covariance(synthetic_returns)
    sample = synthetic_returns.var().to_numpy() * 252
    assert np.allclose(np.diag(cov), sample, rtol=0.3)


def test_estimate_bundles_inputs(synthetic_returns):
    """estimate() returns aligned tickers, mu and covariance."""
    inputs = estimate(synthetic_returns, "shrinkage")
    assert inputs.tickers == list(synthetic_returns.columns)
    assert inputs.mu.shape == (4,)
    assert inputs.cov.shape == (4, 4)
    assert inputs.shrinkage_intensity is not None
