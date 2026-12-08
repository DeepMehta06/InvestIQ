import pytest

from backend.evaluation.walk_forward import (
    ALL_STRATEGIES,
    EQUAL_WEIGHT,
    ML_BLEND,
    ML_RAW,
    compare_estimators,
    compare_with_ml,
    run_walk_forward,
)

ML_TRAIN_DAYS = 800
ML_TEST_DAYS = 300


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


@pytest.fixture(scope="module")
def ml_comparison(long_returns):
    """Every strategy evaluated over the same two rolling windows."""
    return compare_with_ml(
        long_returns, train_days=ML_TRAIN_DAYS, test_days=ML_TEST_DAYS
    )


def test_compare_with_ml_covers_every_strategy(ml_comparison):
    """Each strategy is scored over identical windows, in a fixed order."""
    assert [r.estimator for r in ml_comparison] == list(ALL_STRATEGIES)
    assert {r.n_windows for r in ml_comparison} == {2}
    assert all(r.failed_windows == 0 for r in ml_comparison)
    assert all(r.annual_volatility > 0 for r in ml_comparison)


def test_equal_weight_baseline_matches_hand_calculation(long_returns, ml_comparison):
    """Equal weight earns the plain average of all stocks on the unseen days."""
    result = next(r for r in ml_comparison if r.estimator == EQUAL_WEIGHT)
    unseen = long_returns.iloc[ML_TRAIN_DAYS : ML_TRAIN_DAYS + 2 * ML_TEST_DAYS]
    expected = float(unseen.mean(axis=1).mean() * 252)
    assert result.annual_return == pytest.approx(expected)
    assert result.avg_max_weight == pytest.approx(1.0 / long_returns.shape[1])


def test_ml_strategies_are_valid_long_only_portfolios(ml_comparison):
    """Blended and raw ML portfolios stay fully invested and long only."""
    for name in (ML_BLEND, ML_RAW):
        result = next(r for r in ml_comparison if r.estimator == name)
        assert 1.0 / 4 <= result.avg_max_weight <= 1.0
        assert result.max_drawdown <= 0


def test_ml_comparison_needs_enough_history_per_window(long_returns):
    """A training window shorter than the ML minimum fails the ML strategies."""
    with pytest.raises(ValueError, match="Every window failed"):
        compare_with_ml(long_returns, train_days=500, test_days=500)


def test_compare_with_ml_short_history_raises(synthetic_returns):
    """A history shorter than one window is rejected."""
    with pytest.raises(ValueError, match="Not enough history"):
        compare_with_ml(synthetic_returns, train_days=800, test_days=300)
