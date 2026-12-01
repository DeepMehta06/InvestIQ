import pytest
from httpx import AsyncClient

from backend.data import search
from backend.main import app

RAW = [
    {
        "symbol": "RELIANCE.NS",
        "shortname": "RELIANCE INDUSTRIES LTD",
        "exchDisp": "NSE",
        "quoteType": "EQUITY",
    },
    {
        "symbol": "SAAPL=F",
        "shortname": "Apple Futures",
        "exchDisp": "CME",
        "quoteType": "FUTURE",
    },
    {
        "symbol": "0P0001.BO",
        "shortname": "Some Fund",
        "exchDisp": "Bombay",
        "quoteType": "MUTUALFUND",
    },
    {
        "symbol": "NIFTYBEES.NS",
        "longname": "Nippon Nifty ETF",
        "exchDisp": "NSE",
        "quoteType": "ETF",
    },
    {"quoteType": "EQUITY"},
]


class _FakeSearch:
    def __init__(self, query, max_results, news_count):
        self.quotes = RAW


@pytest.fixture(autouse=True)
def fake_yahoo(monkeypatch):
    """Replace the Yahoo search call and clear the result cache."""
    search._cached_search.cache_clear()
    monkeypatch.setattr(search.yf, "Search", _FakeSearch)


def test_only_stocks_and_etfs_are_returned():
    """Futures, funds and incomplete quotes are dropped."""
    results = search.search_tickers("reliance")
    assert [r["symbol"] for r in results] == ["RELIANCE.NS", "NIFTYBEES.NS"]
    assert results[0] == {
        "symbol": "RELIANCE.NS",
        "name": "RELIANCE INDUSTRIES LTD",
        "exchange": "NSE",
        "type": "EQUITY",
    }
    assert results[1]["name"] == "Nippon Nifty ETF"


def test_limit_is_respected():
    """The result list is capped at the requested limit."""
    assert len(search.search_tickers("reliance", limit=1)) == 1


def test_blank_query_raises():
    """A blank query is rejected with a helpful message."""
    with pytest.raises(ValueError, match="Enter a company name"):
        search.search_tickers("   ")


def test_service_failure_becomes_value_error(monkeypatch):
    """Yahoo failures surface as a friendly ValueError."""

    def boom(*args, **kwargs):
        raise RuntimeError("network down")

    search._cached_search.cache_clear()
    monkeypatch.setattr(search.yf, "Search", boom)
    with pytest.raises(ValueError, match="unavailable"):
        search.search_tickers("tcs")


@pytest.mark.asyncio
async def test_search_endpoint_envelope():
    """The endpoint wraps results in the standard envelope."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/v1/search", params={"q": "reliance"})
    body = response.json()
    assert body["success"] is True
    assert body["data"][0]["symbol"] == "RELIANCE.NS"


@pytest.mark.asyncio
async def test_search_endpoint_requires_query():
    """A missing query fails validation."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/v1/search")
    assert response.status_code == 422
