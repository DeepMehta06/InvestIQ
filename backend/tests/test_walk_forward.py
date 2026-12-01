import pytest

from backend.evaluation.walk_forward import compare_estimators, run_walk_forward


def test_walk_forward_runs_all_estimators(synthetic_returns):
    """Each estimator produces a sensible out-of-sample summary."""
    results = compare_estimators(synthetic_returns, train_days=300, test_days=60)
    assert [r.estimator for r in results] == ["sample", "ewma", "shrinkage"]
    for r in results:
        assert r.n_windows == 5
        assert r.annual_volatility > 0
        assert 0 < r.avg_max_weight <= 1.0
        assert r.max_drawdown <= 0


def test_walk_forward_is_deterministic(synthetic_returns):
    """Identical inputs give identical results."""
    a = run_walk_forward(synthetic_returns, "sample", train_days=300, test_days=60)
    b = run_walk_forward(synthetic_returns, "sample", train_days=300, test_days=60)
    assert a == b


def test_walk_forward_uses_only_unseen_data(synthetic_returns):
    """Out-of-sample windows cover exactly the post-training days."""
    result = run_walk_forward(
        synthetic_returns, "sample", "min_variance", train_days=300, test_days=60
    )
    assert result.n_windows == (len(synthetic_returns) - 300) // 60


def test_walk_forward_short_history_raises(synthetic_returns):
    """A history shorter than one window is rejected."""
    with pytest.raises(ValueError, match="Not enough history"):
        run_walk_forward(synthetic_returns.iloc[:100], "sample")
