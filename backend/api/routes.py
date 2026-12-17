from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.api.models import BacktestRequest, OptimizeRequest
from backend.auth.dependencies import Principal, optional_principal
from backend.core.config import settings
from backend.core.logger import get_logger
from backend.data.fetcher import compute_simple_returns, fetch_prices
from backend.data.search import search_tickers
from backend.db.database import get_db
from backend.db.models import RunRecord
from backend.evaluation.backtest import run_backtest
from backend.optimization.pipeline import run_pipeline

logger = get_logger(__name__)
router = APIRouter(prefix="/api/v1")


@router.get("/health")
async def health() -> dict:
    """Health check endpoint.

    Returns:
        JSON with service status and version.
    """
    logger.info("Health check called")
    return {
        "success": True,
        "data": {
            "status": "ok",
            "version": settings.version,
        },
        "error": None,
    }


def _record_run(
    db: Session, principal: Principal | None, kind: str, request: dict, summary: dict
) -> None:
    if principal is None:
        return
    try:
        db.add(
            RunRecord(
                user_id=principal.user.id, kind=kind, request=request, summary=summary
            )
        )
        db.commit()
    except Exception as exc:  # history is best effort; never fail the run for it
        db.rollback()
        logger.warning("Could not record run history: %s", exc)


@router.post("/optimize")
def optimize(
    request: OptimizeRequest,
    principal: Principal | None = Depends(optional_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Run portfolio optimization and return weights, metrics, and frontier.

    Declared as a plain function so FastAPI runs the blocking data fetch and
    solver calls in its thread pool instead of stalling the event loop.

    Args:
        request: OptimizeRequest with assets, dates, method, and objective.

    Returns:
        JSON envelope with the optimization result or an error message.
    """
    logger.info(
        "Optimize called - assets: %s, method: %s, objective: %s, estimator: %s",
        request.assets,
        request.method,
        request.objective,
        request.return_estimator,
    )

    try:
        data = run_pipeline(request)
    except ValueError as e:
        logger.warning("Validation error in /optimize: %s", e)
        return {"success": False, "data": None, "error": str(e)}
    except Exception as e:
        logger.error("Unexpected error in /optimize: %s", e, exc_info=True)
        return {
            "success": False,
            "data": None,
            "error": "Internal server error. Check backend logs.",
        }
    _record_run(
        db,
        principal,
        "optimization",
        request.model_dump(),
        {
            "assets": request.assets,
            "method": request.method,
            "objective": request.objective,
            "return_estimator": data["return_estimator"],
            "metrics": data["metrics"],
        },
    )
    return {"success": True, "data": data, "error": None}


@router.post("/backtest")
def backtest(
    request: BacktestRequest,
    principal: Principal | None = Depends(optional_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Walk-forward out-of-sample comparison of every strategy.

    Args:
        request: Assets, date range, objective and window lengths.

    Returns:
        JSON envelope with stitched out-of-sample series per strategy.
    """
    logger.info(
        "Backtest called - assets: %s, objective: %s, ml: %s",
        request.assets,
        request.objective,
        request.include_ml,
    )
    try:
        prices = fetch_prices(request.assets, request.start_date, request.end_date)
        returns = compute_simple_returns(prices[request.assets])
        data = run_backtest(
            returns,
            request.objective,
            request.train_days,
            request.test_days,
            request.risk_free_rate,
            request.include_ml,
        )
    except ValueError as e:
        logger.warning("Validation error in /backtest: %s", e)
        return {"success": False, "data": None, "error": str(e)}
    except Exception as e:
        logger.error("Unexpected error in /backtest: %s", e, exc_info=True)
        return {
            "success": False,
            "data": None,
            "error": "Internal server error. Check backend logs.",
        }
    data["assets"] = request.assets
    data["date_range"] = {"start": request.start_date, "end": request.end_date}
    _record_run(
        db,
        principal,
        "backtest",
        request.model_dump(),
        {
            "assets": request.assets,
            "objective": request.objective,
            "include_ml": request.include_ml,
            "sharpe": {
                s["strategy"]: s["summary"]["sharpe"]
                for s in data["strategies"]
                if "summary" in s
            },
        },
    )
    return {"success": True, "data": data, "error": None}


@router.get("/search")
def search(q: str = Query(..., min_length=1, max_length=50)) -> dict:
    """Search Yahoo Finance for stocks and ETFs by company name or ticker.

    Args:
        q: Company name or ticker fragment.

    Returns:
        JSON envelope whose data is a list of matches with symbol, name,
        exchange and type.
    """
    try:
        return {"success": True, "data": search_tickers(q), "error": None}
    except ValueError as e:
        return {"success": False, "data": None, "error": str(e)}
