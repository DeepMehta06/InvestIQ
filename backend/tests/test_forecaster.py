import numpy as np
import pandas as pd
import pytest

from backend.core.config import settings
from backend.ml.features import build_dataset
from backend.ml.forecaster import (
    ENSEMBLE,
    FOREST,
    NAIVE,
    RIDGE,
    forecast,
    validate,
    walk_forward_folds,
)

N_DAYS = 1500
TICKERS = ["AAA", "BBB", "CCC", "DDD"]


def _noise_returns(seed: int) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    index = pd.bdate_range("2018-01-01", periods=N_DAYS)
    values = rng.normal(0.0003, 0.012, size=(N_DAYS, len(TICKERS)))
    return pd.DataFrame(values, index=index, columns=TICKERS)


def _trending_returns(seed: int) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    index = pd.bdate_range("2018-01-01", periods=N_DAYS)
    drift = np.zeros((N_DAYS, len(TICKERS)))
    for t in range(1, N_DAYS):
        drift[t] = 0.98 * drift[t - 1] + rng.normal(0, 0.0006, len(TICKERS))
    values = drift + rng.normal(0, 0.01, size=(N_DAYS, len(TICKERS)))
    return pd.DataFrame(values, index=index, columns=TICKERS)


@pytest.fixture(scope="module")
def trending_dataset():
    """Dataset whose returns carry persistent drift the models can learn."""
    return build_dataset(_trending_returns(11))


@pytest.fixture(scope="module")
def noise_dataset():
    """Dataset of pure noise where nothing is predictable."""
    return build_dataset(_noise_returns(5))


def test_folds_never_let_training_labels_reach_the_test_block():
    """Each fold's training dates end at least one horizon before its test block."""
    n_dates = 600
    codes = np.repeat(np.arange(n_dates), 3)
    horizon = 21
    folds = walk_forward_folds(codes, n_dates, 5, horizon)
    assert len(folds) == 5
    for train, test in folds:
        assert not (train & test).any()
        assert codes[train].max() + horizon < codes[test].min()


def test_folds_are_chronological_and_expanding():
    """Test blocks move forward in time and training sets only grow."""
    n_dates = 600
    codes = np.repeat(np.arange(n_dates), 2)
    folds = walk_forward_folds(codes, n_dates, 5, 21)
    starts = [codes[test].min() for _, test in folds]
    sizes = [int(train.sum()) for train, _ in folds]
    assert starts == sorted(starts)
    assert sizes == sorted(sizes)
    assert codes[folds[-1][1]].max() == n_dates - 1


def test_folds_reject_blocks_shorter_than_horizon():
    """Too little history for the requested folds raises a clear error."""
    codes = np.arange(100)
    with pytest.raises(ValueError, match="Widen the date range"):
        walk_forward_folds(codes, 100, 5, 21)


def test_learns_planted_signal(trending_dataset):
    """Models beat the naive average month when persistent drift exists."""
    report = validate(trending_dataset)
    ensemble = report.scores[ENSEMBLE]
    assert ensemble.r2_vs_naive > 0.02
    assert ensemble.rank_ic is not None and ensemble.rank_ic > 0.1


def test_noise_shows_no_real_skill(noise_dataset):
    """On pure noise the models cannot meaningfully beat the naive baseline."""
    report = validate(noise_dataset)
    assert report.scores[ENSEMBLE].r2_vs_naive < 0.02


def test_report_structure(trending_dataset):
    """Report lists every predictor, valid weights and an out-of-sample window."""
    report = validate(trending_dataset)
    assert set(report.scores) == {RIDGE, FOREST, ENSEMBLE, NAIVE}
    assert report.weights[RIDGE] + report.weights[FOREST] == pytest.approx(1.0)
    assert all(w > 0 for w in report.weights.values())
    assert report.n_folds == settings.ml_cv_splits
    assert report.test_start < report.test_end
    assert report.scores[NAIVE].r2_vs_naive == pytest.approx(0.0)
    assert report.scores[NAIVE].rank_ic is None


def test_test_period_starts_after_first_block(trending_dataset):
    """Nothing before the first test block is scored out of sample."""
    report = validate(trending_dataset)
    dates = (
        trending_dataset.features.index.get_level_values("date").unique().sort_values()
    )
    first_block = len(dates) // (settings.ml_cv_splits + 1)
    assert report.test_start == dates[first_block]


def test_forecast_covers_every_stock(trending_dataset):
    """One finite forecast per stock from each model and the ensemble."""
    result = forecast(trending_dataset)
    assert list(result.predictions.index) == TICKERS
    assert list(result.predictions.columns) == [RIDGE, FOREST, ENSEMBLE]
    assert np.isfinite(result.predictions.to_numpy()).all()
    expected = (
        result.report.weights[RIDGE] * result.predictions[RIDGE]
        + result.report.weights[FOREST] * result.predictions[FOREST]
    )
    assert np.allclose(result.predictions[ENSEMBLE], expected)
    assert result.as_of == trending_dataset.as_of
    assert result.horizon == settings.ml_horizon_days


def test_importances_cover_every_feature(trending_dataset):
    """Both models report influence for each feature; forest sums to one."""
    result = forecast(trending_dataset)
    columns = set(trending_dataset.features.columns)
    assert set(result.importances[RIDGE]) == columns
    assert set(result.importances[FOREST]) == columns
    assert sum(result.importances[FOREST].values()) == pytest.approx(1.0)


def test_forecast_is_deterministic(trending_dataset):
    """Identical input gives identical forecasts thanks to the fixed seed."""
    first = forecast(trending_dataset).predictions
    second = forecast(trending_dataset).predictions
    pd.testing.assert_frame_equal(first, second)
