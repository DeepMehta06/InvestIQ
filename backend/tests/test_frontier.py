import numpy as np
import pytest

from backend.optimization.estimators import estimate
from backend.optimization.frontier import generate_frontier, portfolio_point
from backend.optimization.markowitz import min_variance


@pytest.fixture(scope="module")
def inputs(synthetic_returns):
    """Optimizer inputs from the synthetic returns."""
    return estimate(synthetic_returns, "sample")


def test_frontier_is_efficient_and_monotonic(inputs):
    """Returns and volatility never decrease along the frontier."""
    points = generate_frontier(inputs.mu, inputs.cov, inputs.tickers, 0.05, 60)
    assert len(points) == 60
    returns = [p["expected_return"] for p in points]
    vols = [p["volatility"] for p in points]
    assert all(b >= a - 1e-9 for a, b in zip(returns, returns[1:]))
    assert all(b >= a - 1e-6 for a, b in zip(vols, vols[1:]))


def test_frontier_endpoints(inputs):
    """The frontier starts at min variance and ends at the best single asset."""
    points = generate_frontier(inputs.mu, inputs.cov, inputs.tickers, 0.05, 40)
    base = min_variance(inputs.cov)
    assert points[0]["volatility"] == pytest.approx(
        float(np.sqrt(base @ inputs.cov @ base)), abs=1e-5
    )
    assert points[-1]["expected_return"] == pytest.approx(inputs.mu.max(), abs=1e-4)


def test_frontier_weights_are_valid(inputs):
    """Every frontier point holds long-only, fully invested weights."""
    for point in generate_frontier(inputs.mu, inputs.cov, inputs.tickers, 0.05, 25):
        weights = np.array(list(point["weights"].values()))
        assert weights.min() >= 0.0
        assert weights.sum() == pytest.approx(1.0, abs=1e-4)


def test_degenerate_equal_returns_gives_single_point(inputs):
    """When every asset has the same return the frontier collapses to one point."""
    flat_mu = np.full(4, 0.1)
    points = generate_frontier(flat_mu, inputs.cov, inputs.tickers, 0.05, 50)
    assert len(points) == 1


def test_portfolio_point_fields(inputs):
    """portfolio_point reports volatility, return, Sharpe and named weights."""
    w = np.full(4, 0.25)
    point = portfolio_point(w, inputs.mu, inputs.cov, inputs.tickers, 0.05)
    assert set(point) == {"volatility", "expected_return", "sharpe", "weights"}
    assert set(point["weights"]) == set(inputs.tickers)
