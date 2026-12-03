import csv
import io
import zipfile

import pytest
from httpx import AsyncClient

from backend.app.models.medicine import Medicine, MedicineAlternative, MedicinePrice
from backend.app.services.medicine_service import MedicineService
from backend.app.services.ocr_service import ocr_service


DATASET_FIELDS = [
    "id", "name", "price(₹)", "Is_discontinued", "manufacturer_name", "type",
    "pack_size_label", "short_composition1", "short_composition2",
    "substitute0", "substitute1", "substitute2", "substitute3", "substitute4",
    "Consolidated_Side_Effects", "use0", "use1", "use2", "use3", "use4",
    "Chemical Class", "Habit Forming", "Therapeutic Class", "Action Class",
]


def create_dataset_archive(path):
    rows = [
        {
            "id": "1",
            "name": "Zylocef 250 mg Tablet",
            "price(₹)": "56.5",
            "Is_discontinued": "False",
            "manufacturer_name": "Example Pharma",
            "type": "allopathy",
            "pack_size_label": "strip of 10 tablets",
            "short_composition1": "Cefuroxime (250mg)",
            "Consolidated_Side_Effects": "Nausea, Headache",
            "substitute0": "Cefzen 250 mg Tablet",
            "use0": "Treatment of bacterial infections",
            "Therapeutic Class": "ANTI INFECTIVES",
        },
        {
            "id": "2",
            "name": "Cefzen 250 mg Tablet",
            "price(₹)": "44",
            "Is_discontinued": "False",
            "manufacturer_name": "Example Labs",
            "pack_size_label": "strip of 10 tablets",
            "short_composition1": "Cefuroxime (250mg)",
        },
        {
            "id": "1",
            "name": "Second Product 250 mg Tablet",
            "price(₹)": "52",
            "Is_discontinued": "False",
            "short_composition1": "Cefuroxime (250mg)",
        },
    ]
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        with archive.open("medicine.csv", "w") as raw:
            with io.TextIOWrapper(raw, encoding="utf-8", newline="") as text:
                writer = csv.DictWriter(text, fieldnames=DATASET_FIELDS)
                writer.writeheader()
                writer.writerows(rows)


@pytest.mark.asyncio
async def test_imported_dataset_populates_catalog_without_ocr_matching(
    client: AsyncClient,
    db_session,
    tmp_path,
):
    archive_path = tmp_path / "medicines.zip"
    create_dataset_archive(archive_path)
    service = MedicineService()
    db_session.add(Medicine(
        id="m-1",
        name="Metformin 500 mg",
        generic_name="Metformin",
        purpose="Legacy test fixture",
        composition="Metformin 500mg",
        precautions=[],
        side_effects=[],
        source_provenance="Verified Clinical Formulary",
        is_verified=True,
    ))
    await db_session.commit()
    db_session.add(MedicinePrice(
        medicine_id="m-1",
        pharmacy_name="Demo pharmacy",
        price=10,
        pack_size="10 tablets",
        stock="In Stock",
        is_demo=True,
    ))
    db_session.add(MedicineAlternative(
        medicine_id="m-1",
        alternative_name="Demo alternative",
        manufacturer="Demo manufacturer",
        price=10,
        match_type="Demo",
        is_demo=True,
    ))
    await db_session.commit()

    assert await service.import_dataset_if_needed(db_session, archive_path) == 3
    assert await service.import_dataset_if_needed(db_session, archive_path) == 3

    legacy = await service.get_medicine_by_id(db_session, "m-1")
    assert legacy is not None
    assert legacy.is_verified is False
    assert legacy.source_provenance.startswith("Historical demo record")
    assert await service.get_prices_for_medicine(db_session, "m-1") == []
    assert await service.get_alternatives_for_medicine(db_session, "m-1") == []

    lines = ["Tab. Zylocel 250 mg - once daily"]
    parsed = ocr_service.parse_prescription_text(lines[0])
    assert parsed["medicines"][0]["name"] == "Zylocel"

    response = await client.get("/api/v1/medicines?search=Zylocef")
    assert response.status_code == 200
    medicine = response.json()[0]
    assert medicine["id"] == "kaggle-1"
    assert medicine["isVerified"] is False
    assert medicine["referencePrice"] == 56.5
    assert medicine["manufacturerName"] == "Example Pharma"
    assert medicine["datasetSubstitutes"] == ["Cefzen 250 mg Tablet"]
    assert len(await service.get_all_medicines(db_session, limit=1)) == 1
    duplicate = await client.get("/api/v1/medicines/kaggle-1-2")
    assert duplicate.status_code == 200
    assert duplicate.json()["name"] == "Second Product 250 mg Tablet"

    alternatives = await client.get("/api/v1/medicines/kaggle-1/alternatives")
    assert alternatives.status_code == 200
    assert alternatives.json()[0]["name"] == "Cefzen 250 mg Tablet"
    assert alternatives.json()[0]["price"] is None
    assert "not verified" in alternatives.json()[0]["match"]

    prices = await client.get("/api/v1/medicines/kaggle-1/prices")
    assert prices.status_code == 200
    assert prices.json() == []
