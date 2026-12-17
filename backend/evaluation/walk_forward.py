"""Walk-forward comparison of portfolio strategies.

For each rolling window the portfolio is fitted on a training period only and
then scored on the following test period it has never seen. This measures
out-of-sample behaviour, unlike the in-sample report card the API returns.

``compare_estimators`` compares the three historical return estimators.
``compare_with_ml`` adds the blended ML strategy, the raw (unblended) ML
strategy and an equal-weight baseline, all over identical windows. Results over
a few dozen windows are indicative only; they carry no significance test.
"""

from dataclasses import dataclass, field

import numpy as np
import pandas as pd

from backend.core.config import settings
from backend.core.logger import get_logger
from backend.ml.features import build_dataset
from backend.ml.forecaster import forecast
from backend.optimization.estimators import RETURN_ESTIMATORS, estimate
from backend.optimization.markowitz import optimize
from backend.optimization.ml_optimizer import estimates_from_forecast

logger = get_logger(__name__)

EQUAL_WEIGHT = "equal_weight"
ML_BLEND = "ml_blend"
ML_RAW = "ml_raw"
ML_STRATEGIES = (ML_BLEND, ML_RAW)
ALL_STRATEGIES = (*RETURN_ESTIMATORS, EQUAL_WEIGHT, *ML_STRATEGIES)


@dataclass(frozen=True)
class WalkForwardResult:
    """Out-of-sample summary for one strategy.

    Attributes:
        estimator: Strategy name.
        n_windows: Number of rolling windows evaluated.
        annual_return: Annualised mean of the stitched out-of-sample returns.
        annual_volatility: Annualised volatility of the stitched returns.
        sharpe: Out-of-sample Sharpe ratio against the risk-free rate.
        max_drawdown: Maximum drawdown of the stitched out-of-sample path.
        avg_max_weight: Mean of the largest single weight per window.
        failed_windows: Windows skipped because the optimizer was infeasible.
    """

    estimator: str
    n_windows: int
    annual_return: float
    annual_volatility: float
    sharpe: float
    max_drawdown: float
    avg_max_weight: float
    failed_windows: int


@dataclass
class _Accumulator:
    stitched: list[np.ndarray] = field(default_factory=list)
    max_weights: list[float] = field(default_factory=list)
    dates: list[pd.Index] = field(default_factory=list)
    weights: list[np.ndarray | None] = field(default_factory=list)
    failed: int = 0

    def add(self, test: pd.DataFrame, weights: np.ndarray) -> None:
        self.stitched.append(test.to_numpy() @ weights)
        self.max_weights.append(float(weights.max()))
        self.dates.append(test.index)
        self.weights.append(weights)

    def skip(self) -> None:
        self.failed += 1
        self.weights.append(None)


def _summarise(name: str, acc: _Accumulator, rf: float) -> WalkForwardResult:
    if not acc.stitched:
        raise ValueError(f"Every window failed to optimise for '{name}'.")
    path = np.concatenate(acc.stitched)
    days = settings.trading_days_per_year
    annual_return = float(path.mean() * days)
    annual_vol = float(path.std(ddof=1) * np.sqrt(days))
    wealth = np.cumprod(1.0 + path)
    peaks = np.maximum.accumulate(wealth)
    return WalkForwardResult(
        estimator=name,
        n_windows=len(acc.stitched),
        annual_return=annual_return,
        annual_volatility=annual_vol,
        sharpe=(annual_return - rf) / annual_vol if annual_vol > 0 else 0.0,
        max_drawdown=float(np.min(wealth / peaks - 1.0)),
        avg_max_weight=float(np.mean(acc.max_weights)),
        failed_windows=acc.failed,
    )


def _windows(n_days: int, train_days: int, test_days: int):
    start = 0
    while start + train_days + test_days <= n_days:
        yield start, start + train_days, start + train_days + test_days
        start += test_days


def run_walk_forward(
    returns: pd.DataFrame,
    estimator: str,
    objective: str = "max_sharpe",
    train_days: int = 504,
    test_days: int = 63,
    risk_free_rate: float | None = None,
) -> WalkForwardResult:
    """Evaluate one historical estimator with rolling train/test windows.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        estimator: Return estimator name.
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each portfolio.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate. Defaults to settings.

    Returns:
        Out-of-sample summary statistics.

    Raises:
        ValueError: If the history is too short for a single window.
    """
    rf = settings.risk_free_rate if risk_free_rate is None else risk_free_rate
    if len(returns) < train_days + test_days:
        raise ValueError("Not enough history for one train/test window.")

    acc = _Accumulator()
    for a, b, c in _windows(len(returns), train_days, test_days):
        train, test = returns.iloc[a:b], returns.iloc[b:c]
        try:
            inputs = estimate(train, estimator)
            acc.add(test, optimize(inputs.mu, inputs.cov, objective, rf))
        except ValueError:
            acc.skip()
    return _summarise(estimator, acc, rf)


def compare_estimators(
    returns: pd.DataFrame,
    objective: str = "max_sharpe",
    train_days: int = 504,
    test_days: int = 63,
    risk_free_rate: float | None = None,
) -> list[WalkForwardResult]:
    """Run the walk-forward evaluation for every historical estimator.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each portfolio.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate. Defaults to settings.

    Returns:
        One result per estimator, in the order of RETURN_ESTIMATORS.
    """
    return [
        run_walk_forward(
            returns, name, objective, train_days, test_days, risk_free_rate
        )
        for name in RETURN_ESTIMATORS
    ]


def run_strategies(
    returns: pd.DataFrame,
    objective: str,
    train_days: int,
    test_days: int,
    risk_free_rate: float,
    include_ml: bool,
) -> dict[str, "_Accumulator"]:
    """Fit and hold every strategy over identical rolling windows.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each window.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate.
        include_ml: Also train the forecaster per window for the ML strategies.

    Returns:
        Per-strategy accumulators of out-of-sample returns, dates and weights.

    Raises:
        ValueError: If the history is too short for a single window.
    """
    if len(returns) < train_days + test_days:
        raise ValueError("Not enough history for one train/test window.")

    names = ALL_STRATEGIES if include_ml else (*RETURN_ESTIMATORS, EQUAL_WEIGHT)
    n_assets = returns.shape[1]
    accs = {name: _Accumulator() for name in names}
    blends = {ML_BLEND: settings.ml_blend_weight, ML_RAW: 1.0}
    rf = risk_free_rate

    for a, b, c in _windows(len(returns), train_days, test_days):
        train, test = returns.iloc[a:b], returns.iloc[b:c]

        for name in RETURN_ESTIMATORS:
            try:
                inputs = estimate(train, name)
                accs[name].add(test, optimize(inputs.mu, inputs.cov, objective, rf))
            except ValueError:
                accs[name].skip()

        accs[EQUAL_WEIGHT].add(test, np.full(n_assets, 1.0 / n_assets))

        if not include_ml:
            continue
        try:
            dataset = build_dataset(train)
            fitted = forecast(dataset)
        except ValueError as exc:
            logger.warning("ML window skipped: %s", exc)
            for name in ML_STRATEGIES:
                accs[name].skip()
            continue
        for name in ML_STRATEGIES:
            try:
                inputs = estimates_from_forecast(
                    train, dataset, fitted, blends[name]
                ).estimates
                accs[name].add(test, optimize(inputs.mu, inputs.cov, objective, rf))
            except ValueError:
                accs[name].skip()
        logger.info("Walk-forward window ending %s done", train.index[-1].date())

    return accs


def compare_with_ml(
    returns: pd.DataFrame,
    objective: str = "max_sharpe",
    train_days: int | None = None,
    test_days: int = 63,
    risk_free_rate: float | None = None,
) -> list[WalkForwardResult]:
    """Compare every strategy, including ML, over identical rolling windows.

    The forecaster is trained once per window and shared by the blended and
    raw ML strategies. The equal-weight baseline ignores the training data.

    Args:
        returns: Daily simple returns, shape (days, n_assets).
        objective: Optimization objective, max_sharpe or min_variance.
        train_days: Trading days used to fit each window. Defaults to
            ``settings.ml_eval_train_days``.
        test_days: Trading days each fitted portfolio is held for.
        risk_free_rate: Annual risk-free rate. Defaults to settings.

    Returns:
        One result per strategy, in the order of ALL_STRATEGIES.

    Raises:
        ValueError: If the history is too short for a single window.
    """
    rf = settings.risk_free_rate if risk_free_rate is None else risk_free_rate
    train_days = settings.ml_eval_train_days if train_days is None else train_days
    accs = run_strategies(returns, objective, train_days, test_days, rf, True)
    return [_summarise(name, accs[name], rf) for name in ALL_STRATEGIES]
