"""End-to-end optimization pipeline: prices in, contract-shaped result out."""

import numpy as np

from backend.api.models import OptimizeRequest
from backend.core.logger import get_logger
from backend.data.fetcher import compute_simple_returns, fetch_prices
from backend.optimization.estimators import estimate
from backend.optimization.frontier import generate_frontier, portfolio_point
from backend.optimization.markowitz import max_sharpe, min_variance, optimize
from backend.optimization.ml_optimizer import ml_details, ml_estimates
from backend.risk.analytics import build_analytics
from backend.risk.metrics import calculation_details, compute_risk_metrics

logger = get_logger(__name__)


def _optional_point(builder, *args) -> dict | None:
    try:
        return builder(*args)
    except ValueError as exc:
        logger.info("Special portfolio unavailable: %s", exc)
        return None


def run_pipeline(request: OptimizeRequest) -> dict:
    """Run the optimization pipeline for a validated request.

    Args:
        request: Validated optimize request.

    Returns:
        The ``data`` object of the API response: weights, metrics, frontier,
        special portfolios and request metadata.

    Raises:
        ValueError: For data problems, unsupported methods or infeasible inputs.
    """
    if request.method not in ("historical", "ml"):
        raise ValueError(
            f"Method '{request.method}' is not available yet. "
            "Only 'historical' and 'ml' are supported in this release."
        )

    prices = fetch_prices(request.assets, request.start_date, request.end_date)
    returns = compute_simple_returns(prices[request.assets])

    ml_payload = None
    if request.method == "ml":
        ml_result = ml_estimates(returns, request.ml_blend)
        inputs = ml_result.estimates
        ml_payload = ml_details(ml_result)
    else:
        inputs = estimate(returns, request.return_estimator)

    weights = optimize(
        inputs.mu,
        inputs.cov,
        request.objective,
        request.risk_free_rate,
        request.target_return,
    )
    metrics = compute_risk_metrics(
        returns, weights, inputs.mu, inputs.cov, request.risk_free_rate
    )
    frontier = generate_frontier(
        inputs.mu, inputs.cov, inputs.tickers, request.risk_free_rate
    )

    def point(builder, *args):
        return _optional_point(
            lambda: portfolio_point(
                builder(*args),
                inputs.mu,
                inputs.cov,
                inputs.tickers,
                request.risk_free_rate,
            )
        )

    return {
        "weights": {t: round(float(w), 6) for t, w in zip(inputs.tickers, weights)},
        "metrics": metrics,
        "frontier": frontier,
        "details": calculation_details(
            returns, weights, inputs.mu, inputs.cov, request.risk_free_rate
        ),
        "analytics": build_analytics(returns, weights, inputs.cov),
        "min_variance_point": point(min_variance, inputs.cov),
        "max_sharpe_point": point(
            max_sharpe, inputs.mu, inputs.cov, request.risk_free_rate
        ),
        "method": request.method,
        "objective": request.objective,
        "return_estimator": inputs.estimator,
        "shrinkage_intensity": inputs.shrinkage_intensity,
        "ml_details": ml_payload,
        "assets": request.assets,
        "date_range": {"start": request.start_date, "end": request.end_date},
    }
