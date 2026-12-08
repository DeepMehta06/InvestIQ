"""Feature engineering for the ML return forecaster.

Turns a daily-returns table into one row per (date, stock) holding the clues
the models learn from, plus the label: the stock's compounded return over the
next ``ml_horizon_days`` trading days.

Every clue at date t uses only returns up to and including t. The label at
date t uses only returns strictly after t. The last ``horizon`` dates have no
label yet, so they never enter training and are exposed separately as the
rows to predict from.
"""

from dataclasses import dataclass

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)


@dataclass(frozen=True)
class Dataset:
    """Supervised learning table built from a returns history.

    Attributes:
        features: Labelled feature rows indexed by (date, ticker).
        target: Forward compounded return for each row of ``features``.
        latest: Features on the final date, indexed by ticker, to predict from.
        as_of: Final date of the history; the forecast is made as of this day.
        horizon: Number of trading days ahead the target looks.
    """

    features: pd.DataFrame
    target: pd.Series
    latest: pd.DataFrame
    as_of: pd.Timestamp
    horizon: int


def feature_names() -> list[str]:
    """List the feature column names in the order they are built.

    Returns:
        Names derived from the window lengths in settings.
    """
    names = [f"ret_{w}d" for w in settings.ml_momentum_windows]
    names += [f"vol_{w}d" for w in settings.ml_volatility_windows]
    names += ["ma_ratio", "drawdown"]
    return names


def _price_index(returns: pd.DataFrame) -> pd.DataFrame:
    return (1.0 + returns).cumprod()


def forward_returns(returns: pd.DataFrame, horizon: int | None = None) -> pd.DataFrame:
    """Compound each stock's returns over the days after every date.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        horizon: Trading days ahead. Defaults to ``settings.ml_horizon_days``.

    Returns:
        Table of the same shape; the last ``horizon`` rows are NaN because
        their future is not yet known.
    """
    days = settings.ml_horizon_days if horizon is None else horizon
    prices = _price_index(returns)
    return prices.shift(-days) / prices - 1.0


def _feature_frames(returns: pd.DataFrame) -> dict[str, pd.DataFrame]:
    prices = _price_index(returns)
    frames: dict[str, pd.DataFrame] = {}
    for window in settings.ml_momentum_windows:
        frames[f"ret_{window}d"] = prices / prices.shift(window) - 1.0
    for window in settings.ml_volatility_windows:
        frames[f"vol_{window}d"] = returns.rolling(window, min_periods=window).std(
            ddof=1
        )
    short = prices.rolling(
        settings.ml_ma_short_days, min_periods=settings.ml_ma_short_days
    )
    long = prices.rolling(
        settings.ml_ma_long_days, min_periods=settings.ml_ma_long_days
    )
    frames["ma_ratio"] = short.mean() / long.mean() - 1.0
    high = prices.rolling(
        settings.ml_high_window_days, min_periods=settings.ml_high_window_days
    ).max()
    frames["drawdown"] = prices / high - 1.0
    return frames


def _stack(
    frames: dict[str, pd.DataFrame], index: pd.Index, columns: pd.Index
) -> pd.DataFrame:
    long_index = pd.MultiIndex.from_product([index, columns], names=["date", "ticker"])
    data = {name: frame.to_numpy().ravel() for name, frame in frames.items()}
    return pd.DataFrame(data, index=long_index)


def build_features(returns: pd.DataFrame) -> pd.DataFrame:
    """Build the feature table for every date and stock.

    Args:
        returns: Daily simple returns, shape (days, n_assets).

    Returns:
        Rows indexed by (date, ticker). Early rows hold NaN until each
        feature's look-back window has filled.
    """
    frames = _feature_frames(returns)
    return _stack(frames, returns.index, returns.columns)


def build_dataset(returns: pd.DataFrame, horizon: int | None = None) -> Dataset:
    """Assemble the training table and the rows to predict from.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        horizon: Trading days ahead for the label. Defaults to settings.

    Returns:
        A ``Dataset`` with labelled training rows and the latest features.

    Raises:
        ValueError: If the history is shorter than ``ml_min_history_days`` or
            too short for any labelled row to exist.
    """
    days = settings.ml_horizon_days if horizon is None else horizon
    needed = settings.ml_min_history_days
    if len(returns) < needed:
        years = needed / settings.trading_days_per_year
        raise ValueError(
            f"The ML strategy needs at least {needed} trading days "
            f"(about {years:.0f} years) of history, but only {len(returns)} "
            "were found. Widen the date range."
        )

    features = build_features(returns)
    target = _stack(
        {"target": forward_returns(returns, days)}, returns.index, returns.columns
    )["target"]

    complete = features.notna().all(axis=1)
    labelled = complete & target.notna()
    if not labelled.any():
        raise ValueError(
            "Not enough history to build any training example for the ML strategy."
        )

    as_of = returns.index[-1]
    latest = features.xs(as_of, level="date")
    if latest.isna().any().any():
        raise ValueError(
            "Not enough history to compute every ML feature for the latest day."
        )

    logger.info(
        "Built ML dataset: %d training rows, %d features, horizon %d days",
        int(labelled.sum()),
        features.shape[1],
        days,
    )
    return Dataset(
        features=features[labelled],
        target=target[labelled],
        latest=latest,
        as_of=as_of,
        horizon=days,
    )
