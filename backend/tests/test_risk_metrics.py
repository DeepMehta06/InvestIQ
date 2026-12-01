import numpy as np
import pytest
from scipy.stats import norm

from backend.optimization.estimators import estimate
from backend.risk.metrics import (
    calculation_details,
    compute_risk_metrics,
    drawdown_window,
    historical_var_cvar,
    max_drawdown,
    parametric_var,
    sortino_ratio,
)


def test_max_drawdown_known_path():
    """A +10% then -50% path has a -50% drawdown."""
    assert max_drawdown(np.array([0.10, -0.50, 0.20])) == pytest.approx(-0.5)


def test_max_drawdown_monotonic_gains_is_zero():
    """A path that only rises has no drawdown."""
    assert max_drawdown(np.array([0.01, 0.02, 0.03])) == pytest.approx(0.0)


def test_max_drawdown_counts_initial_loss():
    """A loss from the starting value is a drawdown."""
    assert max_drawdown(np.array([-0.2, 0.1])) == pytest.approx(-0.2)


def test_var_cvar_ordering_and_values():
    """CVaR is at least as bad as VaR, and VaR matches the percentile."""
    daily = np.linspace(-0.05, 0.05, 1001)
    var, cvar = historical_var_cvar(daily, 0.95)
    assert var == pytest.approx(np.percentile(daily, 5))
    assert cvar <= var
    assert cvar == pytest.approx(daily[daily <= var].mean())


def test_parametric_var_matches_formula():
    """Parametric VaR equals mean plus z times the sample standard deviation."""
    daily = np.random.default_rng(1).normal(0.0005, 0.01, 2000)
    expected = daily.mean() + norm.ppf(0.05) * daily.std(ddof=1)
    assert parametric_var(daily, 0.95) == pytest.approx(expected)


def test_sortino_zero_without_downside():
    """No returns below the target means no downside deviation."""
    assert sortino_ratio(np.full(50, 0.01), 0.0) == 0.0


def test_sortino_positive_for_profitable_series():
    """A profitable series with some losses has a positive Sortino."""
    daily = np.random.default_rng(3).normal(0.001, 0.01, 1000)
    assert sortino_ratio(daily, 0.0) > 0


def test_compute_risk_metrics_contract_and_consistency(synthetic_returns):
    """The report has every contract key and a self-consistent Sharpe ratio."""
    inputs = estimate(synthetic_returns, "sample")
    w = np.full(4, 0.25)
    m = compute_risk_metrics(synthetic_returns, w, inputs.mu, inputs.cov, 0.05)
    assert set(m) == {
        "expected_return",
        "volatility",
        "sharpe_ratio",
        "sortino_ratio",
        "max_drawdown",
        "var_95",
        "cvar_95",
        "var_95_parametric",
    }
    assert m["sharpe_ratio"] == pytest.approx(
        (m["expected_return"] - 0.05) / m["volatility"]
    )
    assert m["max_drawdown"] <= 0
    assert m["cvar_95"] <= m["var_95"] <= 0


def test_drawdown_window_locates_peak_and_trough():
    """The window runs from the last high to the lowest point after it."""
    import pandas as pd

    dates = pd.bdate_range("2024-01-01", periods=4)
    peak, trough = drawdown_window(np.array([0.10, -0.50, 0.20, 0.01]), dates)
    assert peak == dates[0].date().isoformat()
    assert trough == dates[1].date().isoformat()


def test_calculation_details_reproduce_the_metrics(synthetic_returns):
    """Per-asset inputs in the details rebuild the headline numbers."""
    inputs = estimate(synthetic_returns, "sample")
    w = np.array([0.4, 0.3, 0.2, 0.1])
    metrics = compute_risk_metrics(synthetic_returns, w, inputs.mu, inputs.cov, 0.05)
    details = calculation_details(synthetic_returns, w, inputs.mu, inputs.cov, 0.05)
    rebuilt = sum(a["weight"] * a["expected_return"] for a in details["assets"])
    assert rebuilt == pytest.approx(metrics["expected_return"])
    assert details["trading_days"] == len(synthetic_returns)
    assert details["period"]["start"] < details["period"]["end"]
    assert details["worst_day"] <= metrics["var_95"] <= details["best_day"]
    assert details["days_beyond_var"] >= 1
    assert [a["ticker"] for a in details["assets"]] == list(synthetic_returns.columns)
