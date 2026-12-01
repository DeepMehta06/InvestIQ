"""Ticker lookup against Yahoo Finance search, restricted to stocks and ETFs."""

from functools import lru_cache

import yfinance as yf

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)


def _normalise(quote: dict) -> dict | None:
    symbol = quote.get("symbol")
    kind = quote.get("quoteType")
    if not symbol or kind not in settings.search_quote_types:
        return None
    return {
        "symbol": symbol,
        "name": quote.get("shortname") or quote.get("longname") or symbol,
        "exchange": quote.get("exchDisp") or "",
        "type": kind,
    }


@lru_cache(maxsize=256)
def _cached_search(query: str, limit: int) -> tuple[dict, ...]:
    raw = yf.Search(query, max_results=limit * 2, news_count=0).quotes
    results = [item for item in map(_normalise, raw) if item]
    return tuple(results[:limit])


def search_tickers(query: str, limit: int | None = None) -> list[dict]:
    """Search Yahoo Finance for stocks and ETFs matching a name or ticker.

    Args:
        query: Company name or ticker fragment, e.g. "reliance" or "TCS.NS".
        limit: Maximum number of results. Defaults to settings.

    Returns:
        List of dicts with symbol, name, exchange and type, best match first.

    Raises:
        ValueError: If the query is empty or the lookup service fails.
    """
    cleaned = query.strip().lower()
    if not cleaned:
        raise ValueError("Enter a company name or ticker to search.")
    try:
        results = list(_cached_search(cleaned, limit or settings.search_max_results))
    except Exception as exc:
        logger.warning("Ticker search failed for %r: %s", cleaned, exc)
        raise ValueError(
            "Ticker search is unavailable right now. Try again in a moment."
        ) from exc
    logger.info("Ticker search %r returned %d results", cleaned, len(results))
    return results
