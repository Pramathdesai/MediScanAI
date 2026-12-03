import io
import pytest
from httpx import AsyncClient
from PIL import Image
from backend.app.api.v1.endpoints.prescriptions import _extracted_medicine_name
from backend.app.models.prescription import PrescriptionMedicine
from backend.app.services.ocr_service import OCRService


def create_dummy_prescription_image() -> bytes:
    img = Image.new("RGB", (600, 800), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_ocr_unavailable_does_not_invent_medicine_names(monkeypatch):
    service = OCRService()
    monkeypatch.setattr(service, "tesseract_available", False)

    text, engine = service.extract_text("not-used.jpg")
    result = service.parse_prescription_text(text, ocr_engine=engine)

    assert text == ""
    assert engine == "unavailable"
    assert result["medicines"] == []
    assert "No medicines were guessed" in result["warnings"][0]


def test_prescription_response_always_has_a_visible_medicine_name():
    medicine = PrescriptionMedicine(
        original_extracted_name="   ",
        verified_name="",
    )

    assert _extracted_medicine_name(medicine).startswith("Medicine name unreadable")


def test_existing_prescription_records_return_only_tablet_name_text():
    medicine = PrescriptionMedicine(
        original_extracted_name="Des-OD 5mg Tablet",
        evidence={"matched_line": "7S STUGERON PLUS 14 82 WA - Des -5 ax s"},
    )

    assert _extracted_medicine_name(medicine).startswith("Medicine name unreadable")


def test_prescription_text_is_returned_without_catalog_lookup():
    service = OCRService()
    line = "Tab. Metformin 1000 mg - once daily"

    result = service.parse_prescription_text(line)
    medicine = result["medicines"][0]

    assert medicine["name"] == "Metformin"
    assert medicine["genericName"] == ""
    assert medicine["confidence"] == 0
    assert medicine["uncertainty_status"] == "ocr_only"
    assert medicine["evidence"] == {
        "matched_line": line,
        "line_number": 1,
        "match_method": "ocr_name_text",
    }
    assert "No medicine catalog is searched" in result["warnings"][0]


def test_table_medicine_names_remove_ocr_noise_and_strength():
    assert OCRService._medicine_name_from_table_line("7S. STUGERON PLUS 14 82 WA") == "STUGERON PLUS"
    assert OCRService._medicine_name_from_table_line("STEMETIL MDS") == "STEMETIL MD"
    assert OCRService._medicine_name_from_table_line("SEXPRO IT 40 MG") == "NEXPRO IT"
    assert OCRService._medicine_name_from_table_line("POHL LACTIFIBER 180GM") == "LACTIFIBER"


def test_table_ocr_results_are_returned_as_names_only():
    service = OCRService()
    text = "\n".join([
        "STUGERON PLUS",
        "STEMETIL MD",
        "NEXPRO IT",
        "FLATUNA",
        "LACTIFIBER",
    ])

    result = service.parse_prescription_text(text, ocr_engine="tesseract_table")

    assert [medicine["name"] for medicine in result["medicines"]] == [
        "STUGERON PLUS",
        "STEMETIL MD",
        "NEXPRO IT",
        "FLATUNA",
        "LACTIFIBER",
    ]
    assert all(not medicine["dosage"] for medicine in result["medicines"])


def test_prescription_header_ocr_noise_is_not_reported_as_a_medicine():
    service = OCRService()
    text = "\n".join([
        "Ram Krishna Cancer Care Clinic",
        "DR. JAYANTI G. PATEL",
        "MD weg",
        "C/o Lethargy",
        "L. arm site pain and stiffness",
        "Adv: Vit-D & B12",
    ])

    result = service.parse_prescription_text(text)

    assert result["medicines"] == []
    assert any("No medicine name could be confidently identified" in warning for warning in result["warnings"])


def test_unstructured_medicine_entries_need_a_medicine_form_label():
    service = OCRService()

    assert service.parse_prescription_text("Metformin 500 mg 1-0-1")["medicines"] == []
    assert service.parse_prescription_text("Tab. Metformin 500 mg 1-0-1")["medicines"][0]["name"] == "Metformin"


def test_prescription_lines_show_only_name_before_strength_and_directions():
    service = OCRService()
    text = "\n".join([
        "7S STUGERON PLUS 14 82 WA - Des -5 ax s",
        "— CONNARINE 20 MIS + DIMENEYDRINATE 40 aS",
        "2 = 1 TAB - Wat UBL 1 TAB - GR? Weal UPL",
        "7S STEMETIL MD S 1—e—4 - De -5 ax 10",
        "r pe CCL 250 MS + SIMETHICONE 80 MS. ss",
        "=r SSOMESSA DOLE 40 MG + TTOPRIDE 159 MG ~",
        "j De FLATUONA o—2-2 \"22 ul -2s-5 Kaw y5)",
        "4 ciel RSLs ASE 25 GM + LACTITOL MONOHYDRATE 29 GM",
        "MRS.BHARTIBEN A DESAI (70y, Female) Date: 07-Feb-2073",
        "Google Play / Appstore to view all your prescriptions.",
    ])

    result = service.parse_prescription_text(text)
    names = [medicine["name"] for medicine in result["medicines"]]

    assert names == []

    table_result = service.parse_prescription_text(
        "STUGERON PLUS\nSTEMETIL MD\nNEXPRO IT\nFLATUNA\nLACTIFIBER",
        ocr_engine="tesseract_table",
    )
    assert [medicine["name"] for medicine in table_result["medicines"]] == [
        "STUGERON PLUS",
        "STEMETIL MD",
        "NEXPRO IT",
        "FLATUNA",
        "LACTIFIBER",
    ]


@pytest.mark.asyncio
async def test_prescription_upload_and_analysis_workflow(client: AsyncClient, db_session):
    # Login as patient
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "Patient@123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload valid image
    img_bytes = create_dummy_prescription_image()
    files = {"file": ("prescription.jpg", img_bytes, "image/jpeg")}
    upload_res = await client.post("/api/v1/prescriptions/", files=files, headers=headers)
    assert upload_res.status_code == 200
    rx_data = upload_res.json()
    rx_id = rx_data["id"]
    assert rx_data["status"] == "queued"
    assert rx_data["imageUrl"].startswith("/api/v1/prescriptions/")

    # Trigger analysis job
    analyze_res = await client.post(f"/api/v1/prescriptions/{rx_id}/analyze", headers=headers)
    assert analyze_res.status_code == 200
    job_data = analyze_res.json()
    job_id = job_data["job_id"]
    assert job_id is not None

    import asyncio
    await asyncio.sleep(0.8)

    # Poll job status
    poll_res = await client.get(f"/api/v1/prescriptions/jobs/{job_id}", headers=headers)
    assert poll_res.status_code == 200
    assert poll_res.json()["status"] in ["queued", "processing", "completed"]

    # Verify prescription details after analysis
    detail_res = await client.get(f"/api/v1/prescriptions/{rx_id}", headers=headers)
    assert detail_res.status_code == 200


@pytest.mark.asyncio
async def test_invalid_file_rejected(client: AsyncClient, db_session):
    login_res = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "Patient@123"
    })
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Upload invalid file content
    fake_bytes = b"This is a plain text file pretending to be a JPG"
    files = {"file": ("malicious.jpg", fake_bytes, "image/jpeg")}
    upload_res = await client.post("/api/v1/prescriptions/", files=files, headers=headers)
    assert upload_res.status_code == 400
    assert "Invalid file type" in upload_res.json()["detail"]


@pytest.mark.asyncio
async def test_cross_patient_access_prohibited(client: AsyncClient, db_session):
    # Patient 1 uploads
    login_p1 = await client.post("/api/v1/auth/login", json={
        "email": "anil.kumar@example.com",
        "password": "Patient@123"
    })
    token_p1 = login_p1.json()["access_token"]
    
    img_bytes = create_dummy_prescription_image()
    files = {"file": ("rx.jpg", img_bytes, "image/jpeg")}
    upload_res = await client.post("/api/v1/prescriptions/", files=files, headers={"Authorization": f"Bearer {token_p1}"})
    rx_id = upload_res.json()["id"]

    # Register Patient 2
    reg_p2 = await client.post("/api/v1/auth/register", json={
        "name": "Second Patient",
        "email": "patient2@example.com",
        "password": "Patient@123",
        "role": "patient"
    })
    token_p2 = reg_p2.json()["access_token"]

    # Patient 2 tries to access Patient 1's prescription
    forbidden_res = await client.get(f"/api/v1/prescriptions/{rx_id}", headers={"Authorization": f"Bearer {token_p2}"})
    assert forbidden_res.status_code == 403
