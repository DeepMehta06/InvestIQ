import pytest
from httpx import AsyncClient

from backend.main import app
from backend.optimization import pipeline


@pytest.mark.asyncio
async def test_health_returns_ok():
    """Health returns ok."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"
    assert "version" in body["data"]


@pytest.mark.asyncio
async def test_optimize_fewer_than_two_assets_returns_error():
    """Optimize fewer than two assets returns error."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/optimize",
            json={
                "assets": ["AAPL"],
                "start_date": "2022-01-01",
                "end_date": "2025-01-01",
                "method": "historical",
                "objective": "max_sharpe",
                "risk_free_rate": 0.05,
                "target_return": None,
                "bl_views": None,
            },
        )
    assert response.status_code == 422  # Pydantic validation error


@pytest.mark.asyncio
async def test_optimize_invalid_method_returns_422():
    """Optimize invalid method returns 422."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/optimize",
            json={
                "assets": ["AAPL", "MSFT"],
                "start_date": "2022-01-01",
                "end_date": "2025-01-01",
                "method": "invalid_method",
                "objective": "max_sharpe",
                "risk_free_rate": 0.05,
                "target_return": None,
                "bl_views": None,
            },
        )
    assert response.status_code == 422


PAYLOAD = {
    "assets": ["AAA", "BBB", "CCC", "DDD"],
    "start_date": "2022-01-01",
    "end_date": "2024-06-01",
    "method": "historical",
    "objective": "max_sharpe",
    "risk_free_rate": 0.05,
    "target_return": None,
    "bl_views": None,
}


@pytest.mark.asyncio
async def test_optimize_returns_real_result(monkeypatch, synthetic_prices):
    """Optimize returns real weights, metrics and a frontier."""
    monkeypatch.setattr(pipeline, "fetch_prices", lambda *a, **k: synthetic_prices)
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post("/api/v1/optimize", json=PAYLOAD)
    body = response.json()
    assert body["success"] is True
    data = body["data"]
    assert sum(data["weights"].values()) == pytest.approx(1.0, abs=1e-4)
    assert data["metrics"]["volatility"] > 0
    assert len(data["frontier"]) > 100


@pytest.mark.asyncio
async def test_optimize_unimplemented_method_returns_error(
    monkeypatch, synthetic_prices
):
    """Unsupported methods return the error envelope, not a server error."""
    monkeypatch.setattr(pipeline, "fetch_prices", lambda *a, **k: synthetic_prices)
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/optimize", json={**PAYLOAD, "method": "ml"}
        )
    body = response.json()
    assert body["success"] is False
    assert "not available yet" in body["error"]


@pytest.mark.asyncio
async def test_optimize_invalid_estimator_returns_422():
    """An unknown return estimator fails request validation."""
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post(
            "/api/v1/optimize", json={**PAYLOAD, "return_estimator": "median"}
        )
    assert response.status_code == 422
