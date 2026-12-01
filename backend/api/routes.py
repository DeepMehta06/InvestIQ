from fastapi import APIRouter, Query

from backend.api.models import OptimizeRequest
from backend.core.config import settings
from backend.core.logger import get_logger
from backend.data.search import search_tickers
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


@router.post("/optimize")
def optimize(request: OptimizeRequest) -> dict:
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
        return {"success": True, "data": run_pipeline(request), "error": None}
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
