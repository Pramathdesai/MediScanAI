import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_catalog_does_not_fall_back_to_mock_medicines(client: AsyncClient):
    response = await client.get("/api/v1/medicines/")

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.asyncio
async def test_missing_medicine_returns_not_found(client: AsyncClient):
    response = await client.get("/api/v1/medicines/not-in-catalog")

    assert response.status_code == 404
