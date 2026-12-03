import pytest
from httpx import AsyncClient
from backend.tests.test_prescriptions import create_dummy_prescription_image


@pytest.mark.asyncio
async def test_doctor_verification_workflow(client: AsyncClient, db_session):
    # Patient uploads and triggers analysis
    login_p = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    token_p = login_p.json()["access_token"]
    
    img = create_dummy_prescription_image()
    files = {"file": ("rx.jpg", img, "image/jpeg")}
    upload_res = await client.post("/api/v1/prescriptions/", files=files, headers={"Authorization": f"Bearer {token_p}"})
    rx_id = upload_res.json()["id"]

    await client.post(f"/api/v1/prescriptions/{rx_id}/analyze", headers={"Authorization": f"Bearer {token_p}"})

    import asyncio
    await asyncio.sleep(0.8)

    # Doctor logs in
    login_d = await client.post("/api/v1/auth/login", json={
        "email": "dr.patel@mediscan.ai",
        "password": "password123"
    })
    token_d = login_d.json()["access_token"]
    headers_d = {"Authorization": f"Bearer {token_d}"}

    # Doctor views pending reviews
    reviews_res = await client.get("/api/v1/doctor/reviews", headers=headers_d)
    assert reviews_res.status_code == 200

    # Doctor views detail
    detail_res = await client.get(f"/api/v1/doctor/reviews/{rx_id}", headers=headers_d)
    assert detail_res.status_code == 200
    rx_review = detail_res.json()
    assert len(rx_review["medicines"]) >= 1
    med_id = rx_review["medicines"][0]["id"]

    # Doctor edits/corrects a medicine field
    edit_res = await client.patch(
        f"/api/v1/doctor/reviews/{rx_id}/medicines/{med_id}",
        json={
            "dosage": "1 tablet (500mg)",
            "instructions": "Strictly after food with full glass of water"
        },
        headers=headers_d
    )
    assert edit_res.status_code == 200
    assert edit_res.json()["verified_dosage"] == "1 tablet (500mg)"

    # Doctor submits verification decision
    verify_res = await client.post(
        f"/api/v1/doctor/reviews/{rx_id}/verify",
        json={"decision": "verified", "review_notes": "Reviewed and dosage confirmed against medical standard."},
        headers=headers_d
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["new_status"] == "verified"


@pytest.mark.asyncio
async def test_patient_cannot_perform_doctor_actions(client: AsyncClient, db_session):
    login_p = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "password123"
    })
    token_p = login_p.json()["access_token"]

    res = await client.get("/api/v1/doctor/reviews", headers={"Authorization": f"Bearer {token_p}"})
    assert res.status_code == 403
