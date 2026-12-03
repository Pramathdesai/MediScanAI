import csv
import hashlib
import io
import logging
import zipfile
from pathlib import Path
from typing import List, Optional

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert as postgresql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.models.medicine import (
    Medicine,
    MedicineAlternative,
    MedicineDatasetDetail,
    MedicineDatasetImport,
    MedicinePrice,
)

logger = logging.getLogger(__name__)

DATASET_SOURCE = "Kaggle: Extensive A-Z Medicines Dataset of India (MIT)"
LEGACY_SOURCE = "Historical demo record retained for existing prescription references; not in catalog"
LEGACY_SEED_IDS = ("m-1", "m-2", "m-3", "m-4")
IMPORT_BATCH_SIZE = 2000


class MedicineService:
    @staticmethod
    def _clean(value: Optional[str]) -> str:
        return (value or "").strip()

    @staticmethod
    def _float_or_none(value: Optional[str]) -> Optional[float]:
        try:
            return float(value) if value and value.strip() else None
        except ValueError:
            return None

    @staticmethod
    def _bool(value: Optional[str]) -> bool:
        return (value or "").strip().lower() == "true"

    @staticmethod
    def _zip_digest(archive_path: Path) -> str:
        digest = hashlib.sha256()
        with archive_path.open("rb") as archive:
            for chunk in iter(lambda: archive.read(1024 * 1024), b""):
                digest.update(chunk)
        return digest.hexdigest()

    async def import_dataset_if_needed(
        self,
        db: AsyncSession,
        archive_path: Optional[Path] = None,
    ) -> int:
        archive_path = archive_path or Path(settings.MEDICINE_DATASET_ZIP)
        if not archive_path.is_file():
            raise FileNotFoundError(
                f"Medicine dataset archive is missing: {archive_path}. "
                "Place the Kaggle dataset ZIP at this path or configure MEDICINE_DATASET_ZIP."
            )

        archive_digest = self._zip_digest(archive_path)
        imported = await db.get(MedicineDatasetImport, "india-medicines")
        if imported and imported.archive_sha256 == archive_digest:
            existing_count = (
                await db.execute(
                    select(func.count())
                    .select_from(Medicine)
                    .where(Medicine.source_provenance == DATASET_SOURCE)
                )
            ).scalar_one()
            if existing_count == imported.row_count:
                return imported.row_count

        with zipfile.ZipFile(archive_path) as archive:
            csv_names = [name for name in archive.namelist() if name.lower().endswith(".csv")]
            if len(csv_names) != 1:
                raise ValueError(
                    f"Expected one CSV in the medicine dataset archive, found {len(csv_names)}."
                )
            csv_stream = archive.open(csv_names[0])
            reader = csv.DictReader(io.TextIOWrapper(csv_stream, encoding="utf-8-sig", newline=""))
            required_columns = {"id", "name", "price(₹)", "short_composition1"}
            if not reader.fieldnames or not required_columns.issubset(reader.fieldnames):
                raise ValueError("The medicine dataset CSV is missing required columns.")

            await self._remove_legacy_seed(db)
            row_count = 0
            dataset_id_occurrences: dict[str, int] = {}
            medicine_batch = []
            detail_batch = []

            for row in reader:
                dataset_id = self._clean(row.get("id"))
                name = self._clean(row.get("name"))
                if not dataset_id or not name:
                    continue

                composition_parts = [
                    self._clean(row.get("short_composition1")),
                    self._clean(row.get("short_composition2")),
                ]
                composition = " + ".join(part for part in composition_parts if part) or name
                uses = [self._clean(row.get(f"use{i}")) for i in range(5)]
                uses = [use for use in uses if use]
                purpose = "; ".join(uses) or "Purpose not listed in the source dataset."
                side_effects = [
                    item.strip()
                    for item in self._clean(row.get("Consolidated_Side_Effects")).split(",")
                    if item.strip()
                ]
                substitutes = [
                    self._clean(row.get(f"substitute{i}"))
                    for i in range(5)
                    if self._clean(row.get(f"substitute{i}"))
                ]
                occurrence = dataset_id_occurrences.get(dataset_id, 0) + 1
                dataset_id_occurrences[dataset_id] = occurrence
                medicine_id = (
                    f"kaggle-{dataset_id}"
                    if occurrence == 1
                    else f"kaggle-{dataset_id}-{occurrence}"
                )

                medicine_batch.append({
                    "id": medicine_id,
                    "name": name[:255],
                    "generic_name": (composition[:255] or name[:255]),
                    "purpose": purpose,
                    "composition": composition[:255],
                    "precautions": [],
                    "side_effects": side_effects,
                    "source_provenance": DATASET_SOURCE,
                    "is_verified": False,
                })
                detail_batch.append({
                    "medicine_id": medicine_id,
                    "dataset_id": dataset_id[:50],
                    "reference_price": self._float_or_none(row.get("price(₹)")),
                    "manufacturer_name": self._clean(row.get("manufacturer_name"))[:255] or None,
                    "pack_size_label": self._clean(row.get("pack_size_label"))[:255] or None,
                    "is_discontinued": self._bool(row.get("Is_discontinued")),
                    "substitutes": substitutes,
                    "medicine_type": self._clean(row.get("type"))[:100] or None,
                    "chemical_class": self._clean(row.get("Chemical Class"))[:255] or None,
                    "therapeutic_class": self._clean(row.get("Therapeutic Class"))[:255] or None,
                    "habit_forming": self._clean(row.get("Habit Forming"))[:50] or None,
                    "action_class": self._clean(row.get("Action Class"))[:255] or None,
                })
                row_count += 1

                if len(medicine_batch) >= IMPORT_BATCH_SIZE:
                    await self._insert_batch(db, medicine_batch, detail_batch)
                    medicine_batch.clear()
                    detail_batch.clear()

            if medicine_batch:
                await self._insert_batch(db, medicine_batch, detail_batch)

        if imported:
            imported.archive_sha256 = archive_digest
            imported.row_count = row_count
        else:
            db.add(MedicineDatasetImport(
                id="india-medicines",
                archive_sha256=archive_digest,
                row_count=row_count,
            ))
        await db.commit()
        logger.info("Imported %s medicine records from %s", row_count, archive_path.name)
        return row_count

    async def _insert_batch(self, db: AsyncSession, medicines: list, details: list) -> None:
        dialect = db.bind.dialect.name
        insert = sqlite_insert if dialect == "sqlite" else postgresql_insert
        if dialect not in {"sqlite", "postgresql"}:
            raise ValueError(f"Unsupported database dialect for medicine dataset import: {dialect}")

        medicine_statement = insert(Medicine.__table__)
        medicine_updates = {
            column.name: getattr(medicine_statement.excluded, column.name)
            for column in Medicine.__table__.columns
            if column.name != "id"
        }
        await db.execute(
            medicine_statement.on_conflict_do_update(
                index_elements=[Medicine.__table__.c.id],
                set_=medicine_updates,
            ),
            medicines,
        )

        detail_statement = insert(MedicineDatasetDetail.__table__)
        detail_updates = {
            column.name: getattr(detail_statement.excluded, column.name)
            for column in MedicineDatasetDetail.__table__.columns
            if column.name != "medicine_id"
        }
        await db.execute(
            detail_statement.on_conflict_do_update(
                index_elements=[MedicineDatasetDetail.__table__.c.medicine_id],
                set_=detail_updates,
            ),
            details,
        )

    async def _remove_legacy_seed(self, db: AsyncSession) -> None:
        legacy_ids = select(Medicine.id).where(
            Medicine.id.in_(LEGACY_SEED_IDS),
            Medicine.source_provenance == "Verified Clinical Formulary",
        )
        await db.execute(delete(MedicinePrice).where(MedicinePrice.medicine_id.in_(legacy_ids)))
        await db.execute(delete(MedicineAlternative).where(MedicineAlternative.medicine_id.in_(legacy_ids)))
        await db.execute(
            update(Medicine)
            .where(
                Medicine.id.in_(LEGACY_SEED_IDS),
                Medicine.source_provenance == "Verified Clinical Formulary",
            )
            .values(source_provenance=LEGACY_SOURCE, is_verified=False)
        )

    async def get_all_medicines(
        self,
        db: AsyncSession,
        search: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> List[Medicine]:
        statement = (
            select(Medicine)
            .options(selectinload(Medicine.dataset_details))
            .where(Medicine.source_provenance != LEGACY_SOURCE)
            .order_by(Medicine.name)
            .limit(limit)
            .offset(offset)
        )
        if search:
            query = f"%{search.strip()}%"
            statement = statement.where(
                Medicine.name.ilike(query)
                | Medicine.generic_name.ilike(query)
                | Medicine.composition.ilike(query)
            )
        result = await db.execute(statement)
        return list(result.scalars().all())

    async def get_medicine_by_id(self, db: AsyncSession, medicine_id: str) -> Optional[Medicine]:
        result = await db.execute(
            select(Medicine)
            .options(selectinload(Medicine.dataset_details))
            .where(Medicine.id == medicine_id)
        )
        return result.scalar_one_or_none()

    async def get_prices_for_medicine(self, db: AsyncSession, medicine_id: str) -> List[MedicinePrice]:
        result = await db.execute(select(MedicinePrice).where(MedicinePrice.medicine_id == medicine_id))
        return list(result.scalars().all())

    async def get_alternatives_for_medicine(
        self,
        db: AsyncSession,
        medicine_id: str,
    ) -> List[MedicineAlternative]:
        result = await db.execute(
            select(MedicineAlternative).where(MedicineAlternative.medicine_id == medicine_id)
        )
        return list(result.scalars().all())

medicine_service = MedicineService()
