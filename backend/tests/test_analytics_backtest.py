import numpy as np
import pytest
from httpx import AsyncClient

from backend.evaluation.backtest import run_backtest
from backend.main import app
from backend.optimization.estimators import estimate
from backend.optimization.markowitz import optimize
from backend.risk.analytics import (
    build_analytics,
    correlation_from_cov,
    downsample_index,
    risk_contributions,
)


def test_risk_contributions_sum_to_volatility(synthetic_returns):
    """Euler contributions add up exactly to portfolio volatility."""
    inputs = estimate(synthetic_returns, "sample")
    w = optimize(inputs.mu, inputs.cov, "max_sharpe", 0.05)
    rc = risk_contributions(w, inputs.cov)
    assert rc.sum() == pytest.approx(np.sqrt(w @ inputs.cov @ w))


def test_correlation_has_unit_diagonal_and_is_symmetric(synthetic_returns):
    """The correlation matrix is symmetric with ones on the diagonal."""
    corr = correlation_from_cov(estimate(synthetic_returns, "sample").cov)
    assert np.allclose(np.diag(corr), 1.0)
    assert np.allclose(corr, corr.T)
    assert np.all(np.abs(corr) <= 1.0)


def test_downsample_keeps_bounds():
    """Downsampling keeps the first and last positions and respects the cap."""
    keep = downsample_index(1000, 100)
    assert keep[0] == 0 and keep[-1] == 999 and len(keep) <= 100


def test_analytics_series_match_metrics(synthetic_returns):
    """Final wealth equals the compounded portfolio return; drawdown never positive."""
    inputs = estimate(synthetic_returns, "sample")
    w = optimize(inputs.mu, inputs.cov, "min_variance", 0.05)
    payload = build_analytics(synthetic_returns, w, inputs.cov)
    daily = synthetic_returns.to_numpy() @ w
    assert payload["sample"] == "in_sample"
    assert payload["series"]["portfolio_wealth"][-1] == pytest.approx(
        np.prod(1 + daily), rel=1e-5
    )
    assert max(payload["series"]["portfolio_drawdown"]) <= 0
    assert sum(payload["histogram"]["counts"]) == len(daily)


def test_backtest_is_out_of_sample_and_consistent(synthetic_returns):
    """Backtest windows start after training and turnover is a valid fraction."""
    result = run_backtest(synthetic_returns, "max_sharpe", 300, 60, 0.05, False)
    assert result["sample"] == "out_of_sample"
    assert result["first_test_date"] == synthetic_returns.index[300].date().isoformat()
    names = [s["strategy"] for s in result["strategies"]]
    assert names == ["sample", "ewma", "shrinkage", "equal_weight"]
    for s in result["strategies"]:
        assert s["summary"]["n_windows"] == 5
        assert s["series"]["dates"][0] >= result["first_test_date"]
        for p in s["periods"]:
            assert p["turnover"] is None or 0 <= p["turnover"] <= 1
    equal = next(s for s in result["strategies"] if s["strategy"] == "equal_weight")
    assert all(p["turnover"] in (None, 0.0) for p in equal["periods"])


@pytest.mark.asyncio
async def test_backtest_endpoint(monkeypatch, synthetic_prices):
    """The endpoint returns a successful envelope for valid input."""
    from backend.api import routes

    monkeypatch.setattr(routes, "fetch_prices", lambda *a, **k: synthetic_prices)
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/backtest",
            json={
                "assets": ["AAA", "BBB", "CCC", "DDD"],
                "start_date": "2022-01-01",
                "end_date": "2024-06-01",
                "train_days": 300,
                "test_days": 60,
            },
        )
    body = response.json()
    assert body["success"] is True
    assert len(body["data"]["strategies"]) == 4


@pytest.mark.asyncio
async def test_backtest_rejects_target_return_objective():
    """Backtests refuse objectives that need a target."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/backtest",
            json={
                "assets": ["AAA", "BBB"],
                "start_date": "2022-01-01",
                "end_date": "2024-06-01",
                "objective": "target_return",
            },
        )
    assert response.status_code == 422
