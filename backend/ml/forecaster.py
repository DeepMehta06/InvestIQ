"""Train, honestly score and apply the Ridge + Random Forest return forecaster.

One pooled model is fitted on every (date, stock) row so it sees far more
examples than a per-stock model would. Accuracy is measured out of sample with
an expanding-window walk-forward split: each fold trains only on the past and
is tested on a later block of dates, with a gap of one horizon between them so
no training label overlaps the test period.

The two models are combined with weights inversely proportional to their
out-of-sample squared error, so equal skill gives roughly 50/50. Scores are
reported against a naive baseline that always predicts the average month seen
in training. Because consecutive 21-day labels overlap, the effective number of
independent test observations is far smaller than the row count; the scores are
descriptive, not significance tests.
"""

from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from backend.core.config import settings
from backend.core.logger import get_logger
from backend.ml.features import Dataset

logger = get_logger(__name__)

RIDGE = "ridge"
FOREST = "random_forest"
ENSEMBLE = "ensemble"
NAIVE = "naive"
MIN_ASSETS_FOR_RANK_IC = 3


@dataclass(frozen=True)
class ModelScore:
    """Out-of-sample accuracy of one predictor.

    Attributes:
        mse: Mean squared error of the forecast against the realised return.
        r2_vs_naive: One minus the model's squared error over the naive
            baseline's. Positive means better than guessing the average month.
        hit_rate: Share of rows where the forecast had the right sign.
        rank_ic: Mean per-date Spearman correlation between forecasts and
            realised returns across stocks; None with fewer than three stocks.
    """

    mse: float
    r2_vs_naive: float
    hit_rate: float
    rank_ic: float | None


@dataclass(frozen=True)
class ValidationReport:
    """Walk-forward validation summary.

    Attributes:
        n_folds: Number of walk-forward folds.
        n_test_rows: Total out-of-sample (date, stock) rows scored.
        test_start: First date of the first test block.
        test_end: Last date of the last test block.
        scores: Score per predictor: ridge, random_forest, ensemble, naive.
        weights: Ensemble weight of each model, summing to one.
    """

    n_folds: int
    n_test_rows: int
    test_start: pd.Timestamp
    test_end: pd.Timestamp
    scores: dict[str, ModelScore]
    weights: dict[str, float]


@dataclass(frozen=True)
class Forecast:
    """Forecast of each stock's return over the horizon.

    Attributes:
        predictions: Forecast horizon returns by ticker with columns ridge,
            random_forest and ensemble.
        horizon: Trading days the forecast looks ahead.
        as_of: Date the forecast was made.
        report: Out-of-sample validation summary.
        importances: Per-model feature influence. Ridge holds signed standardised
            coefficients (direction and strength); the forest holds importances
            that sum to one.
    """

    predictions: pd.DataFrame
    horizon: int
    as_of: pd.Timestamp
    report: ValidationReport
    importances: dict[str, dict[str, float]]


def _make_ridge():
    return make_pipeline(StandardScaler(), Ridge(alpha=settings.ridge_alpha))


def _make_forest() -> RandomForestRegressor:
    return RandomForestRegressor(
        n_estimators=settings.rf_n_estimators,
        max_depth=settings.rf_max_depth,
        min_samples_leaf=settings.rf_min_samples_leaf,
        max_features=settings.rf_max_features,
        random_state=settings.ml_random_seed,
        n_jobs=settings.ml_n_jobs,
    )


def walk_forward_folds(
    date_codes: np.ndarray, n_dates: int, n_splits: int, horizon: int
) -> list[tuple[np.ndarray, np.ndarray]]:
    """Build expanding-window train/test row masks with a purge gap.

    Dates are cut into ``n_splits + 1`` equal blocks. Fold k is tested on block
    k and trained on every date at least ``horizon`` days before that block, so
    a training label never reaches into the test period.

    Args:
        date_codes: For each row, the position of its date in sorted order.
        n_dates: Number of distinct dates.
        n_splits: Number of folds.
        horizon: Label look-ahead in trading days, used as the purge gap.

    Returns:
        List of (train_mask, test_mask) boolean arrays over rows.

    Raises:
        ValueError: If a date block would be no longer than the horizon.
    """
    block = n_dates // (n_splits + 1)
    if block <= horizon:
        raise ValueError(
            "Not enough history to validate the ML strategy. Widen the date range."
        )
    folds = []
    for k in range(1, n_splits + 1):
        start = k * block
        end = n_dates if k == n_splits else (k + 1) * block
        train = date_codes < start - horizon
        test = (date_codes >= start) & (date_codes < end)
        folds.append((train, test))
    return folds


def _hit_rate(pred: np.ndarray, actual: np.ndarray) -> float:
    return float(np.mean(np.sign(pred) == np.sign(actual)))


def _rank_ic(frame: pd.DataFrame, column: str) -> float | None:
    if frame.index.get_level_values("ticker").nunique() < MIN_ASSETS_FOR_RANK_IC:
        return None
    per_date = frame.groupby(level="date").apply(
        lambda g: g[column].corr(g["actual"], method="spearman")
    )
    value = per_date.mean()
    return None if pd.isna(value) else float(value)


def _score(frame: pd.DataFrame, column: str, naive_sse: float) -> ModelScore:
    actual = frame["actual"].to_numpy()
    pred = frame[column].to_numpy()
    sse = float(np.sum((pred - actual) ** 2))
    return ModelScore(
        mse=sse / len(actual),
        r2_vs_naive=1.0 - sse / naive_sse if naive_sse > 0 else 0.0,
        hit_rate=_hit_rate(pred, actual),
        rank_ic=None if column == NAIVE else _rank_ic(frame, column),
    )


def _out_of_sample(dataset: Dataset) -> tuple[pd.DataFrame, int]:
    features = dataset.features
    target = dataset.target
    dates = features.index.get_level_values("date")
    codes, uniques = pd.factorize(dates, sort=True)
    folds = walk_forward_folds(
        codes, len(uniques), settings.ml_cv_splits, dataset.horizon
    )

    parts = []
    for train, test in folds:
        x_train, y_train = features[train], target[train]
        x_test = features[test]
        ridge = _make_ridge().fit(x_train, y_train)
        forest = _make_forest().fit(x_train, y_train)
        parts.append(
            pd.DataFrame(
                {
                    "actual": target[test],
                    RIDGE: ridge.predict(x_test),
                    FOREST: forest.predict(x_test),
                    NAIVE: float(y_train.mean()),
                },
                index=x_test.index,
            )
        )
    return pd.concat(parts), len(folds)


def _inverse_mse_weights(frame: pd.DataFrame) -> dict[str, float]:
    mse = {
        name: float(np.mean((frame[name] - frame["actual"]) ** 2))
        for name in (RIDGE, FOREST)
    }
    inverse = {name: 1.0 / value for name, value in mse.items()}
    total = sum(inverse.values())
    return {name: value / total for name, value in inverse.items()}


def validate(dataset: Dataset) -> ValidationReport:
    """Score both models and the ensemble on out-of-sample folds.

    Args:
        dataset: Labelled training table from ``build_dataset``.

    Returns:
        Out-of-sample scores, test period and the ensemble weights.

    Raises:
        ValueError: If there is too little history to form the folds.
    """
    frame, n_folds = _out_of_sample(dataset)
    weights = _inverse_mse_weights(frame)
    frame[ENSEMBLE] = weights[RIDGE] * frame[RIDGE] + weights[FOREST] * frame[FOREST]
    naive_sse = float(np.sum((frame[NAIVE] - frame["actual"]) ** 2))
    dates = frame.index.get_level_values("date")
    return ValidationReport(
        n_folds=n_folds,
        n_test_rows=len(frame),
        test_start=dates.min(),
        test_end=dates.max(),
        scores={
            name: _score(frame, name, naive_sse)
            for name in (RIDGE, FOREST, ENSEMBLE, NAIVE)
        },
        weights=weights,
    )


def forecast(dataset: Dataset) -> Forecast:
    """Validate the models, refit on all history and forecast every stock.

    Args:
        dataset: Labelled training table plus the latest feature rows.

    Returns:
        Horizon-return forecasts per stock with the validation report and
        feature importances.

    Raises:
        ValueError: If there is too little history to validate the models.
    """
    report = validate(dataset)
    ridge = _make_ridge().fit(dataset.features, dataset.target)
    forest = _make_forest().fit(dataset.features, dataset.target)

    latest = dataset.latest[dataset.features.columns]
    predictions = pd.DataFrame(
        {RIDGE: ridge.predict(latest), FOREST: forest.predict(latest)},
        index=latest.index,
    )
    predictions[ENSEMBLE] = (
        report.weights[RIDGE] * predictions[RIDGE]
        + report.weights[FOREST] * predictions[FOREST]
    )

    columns = list(dataset.features.columns)
    importances = {
        RIDGE: dict(zip(columns, map(float, ridge[-1].coef_))),
        FOREST: dict(zip(columns, map(float, forest.feature_importances_))),
    }
    logger.info(
        "Forecast made as of %s; ensemble r2 vs naive %.3f",
        dataset.as_of.date(),
        report.scores[ENSEMBLE].r2_vs_naive,
    )
    return Forecast(
        predictions=predictions,
        horizon=dataset.horizon,
        as_of=dataset.as_of,
        report=report,
        importances=importances,
    )
