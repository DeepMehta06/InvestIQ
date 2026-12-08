import pytest

from backend.api.models import OptimizeRequest
from backend.optimization import pipeline
from backend.optimization.pipeline import run_pipeline

ASSETS = ["AAA", "BBB", "CCC", "DDD"]


@pytest.fixture(autouse=True)
def stub_prices(monkeypatch, synthetic_prices):
    """Serve synthetic prices instead of calling Yahoo Finance."""
    monkeypatch.setattr(pipeline, "fetch_prices", lambda *a, **k: synthetic_prices)


def _request(**overrides):
    base = {
        "assets": ASSETS,
        "start_date": "2022-01-01",
        "end_date": "2024-06-01",
        "method": "historical",
        "objective": "max_sharpe",
        "risk_free_rate": 0.05,
    }
    base.update(overrides)
    return OptimizeRequest(**base)


@pytest.mark.parametrize("estimator", ["sample", "ewma", "shrinkage"])
@pytest.mark.parametrize("objective", ["max_sharpe", "min_variance"])
def test_pipeline_returns_complete_result(estimator, objective):
    """Every estimator and objective yields a full, valid result."""
    data = run_pipeline(_request(objective=objective, return_estimator=estimator))
    assert sum(data["weights"].values()) == pytest.approx(1.0, abs=1e-4)
    assert min(data["weights"].values()) >= 0
    assert len(data["frontier"]) > 100
    assert data["min_variance_point"] is not None
    assert data["return_estimator"] == estimator
    assert len(data["details"]["assets"]) == 4
    assert data["details"]["risk_free_rate"] == 0.05
    assert data["date_range"] == {"start": "2022-01-01", "end": "2024-06-01"}


def test_pipeline_target_return_objective():
    """The target_return objective hits the requested return."""
    data = run_pipeline(_request(objective="target_return", target_return=0.15))
    assert data["metrics"]["expected_return"] == pytest.approx(0.15, abs=1e-4)


def test_pipeline_target_return_missing_raises():
    """target_return objective without a target is rejected."""
    with pytest.raises(ValueError, match="target_return is required"):
        run_pipeline(_request(objective="target_return", target_return=None))


def test_black_litterman_not_available_yet():
    """Black-Litterman stays unavailable until its phase."""
    with pytest.raises(ValueError, match="not available yet"):
        run_pipeline(_request(method="bl"))


def test_historical_result_has_no_ml_details():
    """The historical method reports no ML block."""
    assert run_pipeline(_request())["ml_details"] is None


def test_max_sharpe_dominates_min_variance_sharpe():
    """The max Sharpe portfolio has at least the min variance Sharpe ratio."""
    best = run_pipeline(_request(objective="max_sharpe"))["metrics"]["sharpe_ratio"]
    calm = run_pipeline(_request(objective="min_variance"))["metrics"]["sharpe_ratio"]
    assert best >= calm - 1e-9
