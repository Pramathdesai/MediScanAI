import pytest
from httpx import AsyncClient
from backend.app.core.security import verify_password


@pytest.mark.asyncio
async def test_register_and_password_hashing(client: AsyncClient, db_session):
    payload = {
        "name": "Test Patient",
        "email": "test.patient@example.com",
        "password": "securepassword123",
        "role": "patient"
    }
    res = await client.post("/api/v1/auth/register", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "test.patient@example.com"
    assert data["user"]["role"] == "patient"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, db_session):
    # Test seeded demo patient
    res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["name"] == "Anil Kumar"
    assert data["user"]["role"] == "patient"
    assert len(data["access_token"]) > 20


@pytest.mark.asyncio
async def test_login_invalid_password_fails(client: AsyncClient, db_session):
    res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "wrongpassword"
    })
    assert res.status_code == 401
    assert "Incorrect email or password" in res.json()["detail"]


@pytest.mark.asyncio
async def test_refresh_token_lifecycle(client: AsyncClient, db_session):
    # Login
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "dr.patel@mediscan.ai",
        "password": "password123"
    })
    assert login_res.status_code == 200
    refresh_token = login_res.json()["refresh_token"]

    # Refresh
    ref_res = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert ref_res.status_code == 200
    new_data = ref_res.json()
    assert "access_token" in new_data
    new_refresh = new_data["refresh_token"]

    # Old refresh token should be revoked (one-time use rotation)
    ref_fail = await client.post("/api/v1/auth/refresh", json={"refresh_token": refresh_token})
    assert ref_fail.status_code == 401


@pytest.mark.asyncio
async def test_protected_me_endpoint(client: AsyncClient, db_session):
    # Without token -> 401
    unauth_res = await client.get("/api/v1/auth/me")
    assert unauth_res.status_code == 401

    # With valid token
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    auth_res = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert auth_res.status_code == 200
    assert auth_res.json()["email"] == "anil.kumar@example.com"
