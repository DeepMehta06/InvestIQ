import numpy as np
import pytest

from backend.optimization.estimators import estimate
from backend.optimization.markowitz import (
    max_sharpe,
    min_variance,
    optimize,
    target_return_portfolio,
)

RF = 0.05


@pytest.fixture(scope="module")
def inputs(synthetic_returns):
    """Optimizer inputs from the synthetic returns."""
    return estimate(synthetic_returns, "sample")


def _random_portfolios(n_assets, count=300):
    rng = np.random.default_rng(7)
    return rng.dirichlet(np.ones(n_assets), size=count)


def _assert_valid(weights):
    assert weights.min() >= 0.0
    assert weights.sum() == pytest.approx(1.0, abs=1e-9)


def test_min_variance_beats_random_portfolios(inputs):
    """No random long-only portfolio has lower variance than the optimum."""
    w = min_variance(inputs.cov)
    _assert_valid(w)
    best = w @ inputs.cov @ w
    for other in _random_portfolios(4):
        assert best <= other @ inputs.cov @ other + 1e-9


def test_max_sharpe_beats_random_portfolios(inputs):
    """No random long-only portfolio has a higher Sharpe than the optimum."""
    w = max_sharpe(inputs.mu, inputs.cov, RF)
    _assert_valid(w)

    def sharpe(x):
        return (x @ inputs.mu - RF) / np.sqrt(x @ inputs.cov @ x)

    for other in _random_portfolios(4):
        assert sharpe(w) >= sharpe(other) - 1e-9
    assert sharpe(w) >= sharpe(min_variance(inputs.cov)) - 1e-9


def test_target_return_hits_target(inputs):
    """The solved portfolio achieves the requested return."""
    target = float(np.mean(inputs.mu))
    w = target_return_portfolio(inputs.mu, inputs.cov, target)
    _assert_valid(w)
    assert w @ inputs.mu == pytest.approx(target, abs=1e-5)


def test_target_return_out_of_range_raises(inputs):
    """Targets outside the achievable range give a helpful error."""
    with pytest.raises(ValueError, match="not achievable"):
        target_return_portfolio(inputs.mu, inputs.cov, float(inputs.mu.max()) + 0.5)


def test_two_asset_min_variance_matches_closed_form():
    """Two-asset minimum variance matches the analytic solution."""
    s1, s2, rho = 0.2, 0.3, 0.1
    cov = np.array([[s1**2, rho * s1 * s2], [rho * s1 * s2, s2**2]])
    expected_w1 = (s2**2 - rho * s1 * s2) / (s1**2 + s2**2 - 2 * rho * s1 * s2)
    w = min_variance(cov)
    assert w[0] == pytest.approx(expected_w1, abs=1e-5)
    assert w[1] == pytest.approx(1 - expected_w1, abs=1e-5)


def test_max_sharpe_without_excess_return_raises(inputs):
    """Max Sharpe is undefined when no asset beats the risk-free rate."""
    with pytest.raises(ValueError, match="risk-free"):
        max_sharpe(np.array([0.01, 0.02, 0.03, 0.04]), inputs.cov, RF)


def test_optimize_dispatch_and_validation(inputs):
    """optimize() dispatches by objective and validates inputs."""
    for objective in ("max_sharpe", "min_variance"):
        _assert_valid(optimize(inputs.mu, inputs.cov, objective, RF))
    with pytest.raises(ValueError, match="target_return is required"):
        optimize(inputs.mu, inputs.cov, "target_return", RF, None)
    with pytest.raises(ValueError, match="objective must be one of"):
        optimize(inputs.mu, inputs.cov, "bogus", RF)
