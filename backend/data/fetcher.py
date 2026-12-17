import os
import threading
import uuid

import pandas as pd
import yfinance as yf

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)

_registry_lock = threading.Lock()
_key_locks: dict[str, threading.Lock] = {}


def _lock_for(key: str) -> threading.Lock:
    with _registry_lock:
        return _key_locks.setdefault(key, threading.Lock())


def _read_cache(cache_path) -> pd.DataFrame | None:
    if not cache_path.exists():
        return None
    try:
        return pd.read_parquet(cache_path)
    except (OSError, ValueError) as exc:
        logger.warning("Discarding unreadable cache file %s: %s", cache_path.name, exc)
        cache_path.unlink(missing_ok=True)
        return None


def _write_cache(prices: pd.DataFrame, cache_path) -> None:
    tmp = cache_path.with_name(f"{cache_path.name}.{uuid.uuid4().hex}.tmp")
    try:
        prices.to_parquet(tmp)
        os.replace(tmp, cache_path)
    finally:
        tmp.unlink(missing_ok=True)


def fetch_prices(
    tickers: list[str],
    start_date: str,
    end_date: str,
) -> pd.DataFrame:
    """Fetch and cache adjusted closing prices for a list of tickers.

    Args:
        tickers: List of Yahoo Finance ticker symbols, e.g. ['AAPL', 'MSFT'].
        start_date: Start date string in YYYY-MM-DD format.
        end_date: End date string in YYYY-MM-DD format.

    Returns:
        DataFrame of adjusted closing prices, shape (trading_days, n_tickers).
        Index is DatetimeIndex. Columns are ticker symbols.

    Raises:
        ValueError: If any ticker has fewer than settings.min_history_days of data.

    Concurrent requests for the same basket share one download, the cache file
    is written atomically, and an unreadable cache file is discarded and refetched.
    """
    settings.cache_dir.mkdir(exist_ok=True)
    cache_key = f"{'_'.join(sorted(tickers))}_{start_date}_{end_date}.parquet"
    cache_path = settings.cache_dir / cache_key

    with _lock_for(cache_key):
        cached = _read_cache(cache_path)
        if cached is not None:
            logger.info("Loading prices from cache: %s", cache_key)
            return cached
        prices = _download(tickers, start_date, end_date)
        _write_cache(prices, cache_path)
    logger.info("Prices cached: %s", cache_key)
    return prices


def _download(tickers: list[str], start_date: str, end_date: str) -> pd.DataFrame:
    logger.info(
        "Fetching prices from yfinance: %s (%s to %s)", tickers, start_date, end_date
    )
    raw = yf.download(
        tickers, start=start_date, end=end_date, auto_adjust=True, progress=False
    )

    if isinstance(raw.columns, pd.MultiIndex):
        prices = raw["Close"]
    else:
        prices = raw[["Close"]].rename(columns={"Close": tickers[0]})

    prices = prices.dropna(how="all").ffill()

    for ticker in tickers:
        if ticker not in prices.columns or prices[ticker].dropna().empty:
            raise ValueError(
                f"No price data found for {ticker}. Check the ticker symbol "
                "(Indian stocks use .NS for NSE or .BO for BSE, e.g. TCS.NS)."
            )
        if prices[ticker].dropna().shape[0] < settings.min_history_days:
            raise ValueError(
                f"Insufficient data: {ticker} has fewer than "
                f"{settings.min_history_days} trading days in the selected range."
            )

    return prices


def compute_log_returns(prices: pd.DataFrame) -> pd.DataFrame:
    """Compute daily log returns from a price DataFrame.

    Args:
        prices: DataFrame of adjusted closing prices, shape (days, n_assets).

    Returns:
        DataFrame of log returns, shape (days-1, n_assets). First row dropped.
    """
    import numpy as np

    returns = np.log(prices / prices.shift(1)).dropna()
    logger.info("Computed log returns — shape: %s", returns.shape)
    return returns


def compute_simple_returns(prices: pd.DataFrame) -> pd.DataFrame:
    """Compute daily simple (arithmetic) returns from a price DataFrame.

    Simple returns aggregate linearly across assets, so the portfolio return is
    the weighted sum of asset returns. The optimizer and risk engine use these.

    Args:
        prices: DataFrame of adjusted closing prices, shape (days, n_assets).

    Returns:
        DataFrame of simple returns, shape (days-1, n_assets).
    """
    returns = prices.pct_change().dropna()
    logger.info("Computed simple returns - shape: %s", returns.shape)
    return returns
