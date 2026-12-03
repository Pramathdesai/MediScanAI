import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_reminders_crud_and_adherence(client: AsyncClient, db_session):
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # List default seeded reminders
    list_res = await client.get("/api/v1/reminders/", headers=headers)
    assert list_res.status_code == 200
    reminders = list_res.json()
    assert len(reminders) >= 3

    # Create new reminder
    create_res = await client.post(
        "/api/v1/reminders/",
        json={
            "medicineName": "Vitamin D3 60000 IU",
            "dosage": "1 capsule",
            "time": "10:00 AM",
            "frequency": "Weekly"
        },
        headers=headers
    )
    assert create_res.status_code == 200
    new_rem = create_res.json()
    rem_id = new_rem["id"]

    # Record dose event
    dose_res = await client.post(
        f"/api/v1/reminders/{rem_id}/events",
        json={"scheduled_date": "2026-10-14", "status": "taken", "note": "Taken after breakfast"},
        headers=headers
    )
    assert dose_res.status_code == 200
    assert dose_res.json()["status"] == "taken"

    # Idempotent re-submission (e.g. updating note or confirming again)
    dose_res_2 = await client.post(
        f"/api/v1/reminders/{rem_id}/events",
        json={"scheduled_date": "2026-10-14", "status": "taken", "note": "Updated note"},
        headers=headers
    )
    assert dose_res_2.status_code == 200
    assert dose_res_2.json()["note"] == "Updated note"

    # Adherence summary
    adh_res = await client.get("/api/v1/reminders/adherence/summary", headers=headers)
    assert adh_res.status_code == 200
    adh_data = adh_res.json()
    assert adh_data["total_scheduled"] >= 1
    assert adh_data["total_taken"] >= 1
    assert adh_data["adherence_percentage"] > 0
