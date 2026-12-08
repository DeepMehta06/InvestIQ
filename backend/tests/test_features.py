import numpy as np
import pandas as pd
import pytest

from backend.core.config import settings
from backend.ml.features import (
    build_dataset,
    build_features,
    feature_names,
    forward_returns,
)

HORIZON = settings.ml_horizon_days


@pytest.fixture(scope="module")
def long_returns() -> pd.DataFrame:
    """Seeded daily returns long enough to satisfy the ML history requirement."""
    rng = np.random.default_rng(7)
    index = pd.bdate_range("2019-01-01", periods=1000)
    values = rng.normal(0.0004, 0.012, size=(1000, 3))
    return pd.DataFrame(values, index=index, columns=["AAA", "BBB", "CCC"])


def test_feature_columns_match_settings(long_returns):
    """The feature table exposes exactly the configured feature names."""
    features = build_features(long_returns)
    assert list(features.columns) == feature_names()
    assert features.index.names == ["date", "ticker"]
    assert len(features) == len(long_returns) * long_returns.shape[1]


def test_momentum_feature_equals_compounded_return(long_returns):
    """ret_21d at a date is the compounded return of the last 21 days."""
    features = build_features(long_returns)
    position = 300
    date = long_returns.index[position]
    window = long_returns["AAA"].iloc[position - 21 + 1 : position + 1]
    expected = float(np.prod(1.0 + window) - 1.0)
    assert features.loc[(date, "AAA"), "ret_21d"] == pytest.approx(expected)


def test_volatility_feature_is_rolling_std(long_returns):
    """vol_21d at a date is the sample std of the last 21 daily returns."""
    features = build_features(long_returns)
    position = 400
    date = long_returns.index[position]
    window = long_returns["BBB"].iloc[position - 21 + 1 : position + 1]
    assert features.loc[(date, "BBB"), "vol_21d"] == pytest.approx(window.std(ddof=1))


def test_drawdown_is_never_positive(long_returns):
    """Distance from the trailing high cannot be above zero."""
    features = build_features(long_returns).dropna()
    assert (features["drawdown"] <= 1e-12).all()


def test_forward_return_equals_next_days_compounded(long_returns):
    """The label at a date compounds the returns strictly after that date."""
    labels = forward_returns(long_returns, HORIZON)
    position = 250
    window = long_returns["CCC"].iloc[position + 1 : position + 1 + HORIZON]
    expected = float(np.prod(1.0 + window) - 1.0)
    assert labels["CCC"].iloc[position] == pytest.approx(expected)


def test_forward_return_unknown_for_last_horizon_days(long_returns):
    """The final horizon days have no label because their future is unknown."""
    labels = forward_returns(long_returns, HORIZON)
    assert labels.iloc[-HORIZON:].isna().all().all()
    assert labels.iloc[-HORIZON - 1].notna().all()


def test_features_ignore_the_future(long_returns):
    """Changing returns after a cutoff leaves earlier features untouched."""
    cutoff = 600
    altered = long_returns.copy()
    altered.iloc[cutoff + 1 :] = altered.iloc[cutoff + 1 :] * 5.0 + 0.03
    before = build_features(long_returns).xs(long_returns.index[cutoff], level="date")
    after = build_features(altered).xs(long_returns.index[cutoff], level="date")
    pd.testing.assert_frame_equal(before, after)


def test_truncated_history_gives_same_latest_features(long_returns):
    """Predicting as of day k from a short history matches the full table's row k."""
    cutoff = 800
    truncated = long_returns.iloc[: cutoff + 1]
    dataset = build_dataset(truncated)
    full = build_features(long_returns).xs(long_returns.index[cutoff], level="date")
    pd.testing.assert_frame_equal(dataset.latest, full)


def test_training_rows_stop_before_unlabelled_tail(long_returns):
    """No training row is dated inside the final horizon, whose label is unknown."""
    dataset = build_dataset(long_returns)
    last_allowed = long_returns.index[-HORIZON - 1]
    dates = dataset.features.index.get_level_values("date")
    assert dates.max() == last_allowed
    assert dataset.as_of == long_returns.index[-1]
    assert list(dataset.latest.index) == list(long_returns.columns)


def test_training_rows_are_complete_and_aligned(long_returns):
    """Features and target share an index and contain no missing values."""
    dataset = build_dataset(long_returns)
    assert dataset.features.index.equals(dataset.target.index)
    assert not dataset.features.isna().any().any()
    assert not dataset.target.isna().any()
    assert dataset.horizon == HORIZON


def test_short_history_is_rejected(long_returns):
    """Fewer days than the configured minimum raises a plain-language error."""
    short = long_returns.iloc[: settings.ml_min_history_days - 1]
    with pytest.raises(ValueError, match="needs at least"):
        build_dataset(short)
