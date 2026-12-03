import pytest
from httpx import AsyncClient


async def login(client: AsyncClient, email: str) -> str:
    response = await client.post("/api/v1/auth/login", json={
        "email": email,
        "password": "Doctor@123" if email.startswith("dr.") else "Patient@123",
    })
    assert response.status_code == 200
    return response.json()["access_token"]


@pytest.mark.asyncio
async def test_patient_profile_updates_are_persisted(client: AsyncClient, db_session):
    token = await login(client, "anil.kumar@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    response = await client.patch("/api/v1/patients/me", headers=headers, json={
        "name": "Anil Updated",
        "age": 42,
        "phone": "+91 90000 00000",
        "emergencyContact": "+91 91111 11111",
        "bloodGroup": "B+",
        "allergies": "None",
        "address": "New address",
        "chronicConditions": "None",
    })

    assert response.status_code == 200
    assert response.json()["name"] == "Anil Updated"
    assert response.json()["bloodGroup"] == "B+"
    assert response.json()["chronicConditions"] == "None"

    response = await client.get("/api/v1/patients/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["phone"] == "+91 90000 00000"
    assert response.json()["address"] == "New address"

    response = await client.patch("/api/v1/patients/me", headers=headers, json={"age": None})
    assert response.status_code == 200
    assert response.json()["age"] is None


@pytest.mark.asyncio
async def test_doctor_profile_updates_are_persisted(client: AsyncClient, db_session):
    token = await login(client, "dr.patel@mediscan.ai")
    headers = {"Authorization": f"Bearer {token}"}

    response = await client.patch("/api/v1/doctors/me", headers=headers, json={
        "name": "Dr Updated",
        "specialization": "Cardiology",
        "clinic": "Central Clinic",
        "phone": "+91 92222 22222",
        "consultationHours": "Weekdays, 9 AM to 5 PM",
    })

    assert response.status_code == 200
    assert response.json()["name"] == "Dr Updated"
    assert response.json()["consultationHours"] == "Weekdays, 9 AM to 5 PM"
    assert response.json()["phone"] == "+91 92222 22222"

    response = await client.get("/api/v1/doctors/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["specialization"] == "Cardiology"
    assert response.json()["consultationHours"] == "Weekdays, 9 AM to 5 PM"
    assert response.json()["phone"] == "+91 92222 22222"


@pytest.mark.asyncio
async def test_notification_and_privacy_preferences_are_persisted(client: AsyncClient, db_session):
    token = await login(client, "anil.kumar@example.com")
    headers = {"Authorization": f"Bearer {token}"}

    response = await client.get("/api/v1/settings/", headers=headers)
    assert response.status_code == 200
    assert response.json()["notifications_enabled"] is True
    assert response.json()["share_health_data"] is False

    response = await client.patch("/api/v1/settings/", headers=headers, json={
        "notifications_enabled": False,
        "medication_reminders": False,
        "share_health_data": True,
    })
    assert response.status_code == 200
    assert response.json()["notifications_enabled"] is False
    assert response.json()["share_health_data"] is True

    response = await client.get("/api/v1/settings/", headers=headers)
    assert response.status_code == 200
    assert response.json()["medication_reminders"] is False
    assert response.json()["prescription_updates"] is True

    response = await client.patch("/api/v1/settings/", headers=headers, json={
        "accessibility_preferences": {"highContrast": True, "textSize": "large"},
    })
    assert response.status_code == 200
    assert response.json()["accessibility_preferences"]["highContrast"] is True
    assert response.json()["notifications_enabled"] is False
