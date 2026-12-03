import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(String(50), primary_key=True)  # e.g. "m-1", "m-2" or uuid
    name = Column(String(255), index=True, nullable=False)
    generic_name = Column(String(255), index=True, nullable=False)
    purpose = Column(Text, nullable=False)
    composition = Column(String(255), nullable=False)
    precautions = Column(JSON, default=list, nullable=False)
    side_effects = Column(JSON, default=list, nullable=False)
    source_provenance = Column(String(255), default="Verified Clinical Formulary", nullable=False)
    is_verified = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    prescription_medicines = relationship("PrescriptionMedicine", back_populates="catalog_medicine")
    prices = relationship("MedicinePrice", back_populates="medicine", cascade="all, delete-orphan")
    alternatives = relationship("MedicineAlternative", back_populates="medicine", cascade="all, delete-orphan")
    dataset_details = relationship(
        "MedicineDatasetDetail",
        back_populates="medicine",
        cascade="all, delete-orphan",
        uselist=False,
    )


class MedicineDatasetDetail(Base):
    __tablename__ = "medicine_dataset_details"

    medicine_id = Column(
        String(50),
        ForeignKey("medicines.id", ondelete="CASCADE"),
        primary_key=True,
    )
    dataset_id = Column(String(50), nullable=False, index=True)
    reference_price = Column(Float, nullable=True)
    manufacturer_name = Column(String(255), nullable=True)
    pack_size_label = Column(String(255), nullable=True)
    is_discontinued = Column(Boolean, default=False, nullable=False)
    substitutes = Column(JSON, default=list, nullable=False)
    medicine_type = Column(String(100), nullable=True)
    chemical_class = Column(String(255), nullable=True)
    therapeutic_class = Column(String(255), nullable=True)
    habit_forming = Column(String(50), nullable=True)
    action_class = Column(String(255), nullable=True)

    medicine = relationship("Medicine", back_populates="dataset_details")


class MedicineDatasetImport(Base):
    __tablename__ = "medicine_dataset_imports"

    id = Column(String(50), primary_key=True)
    archive_sha256 = Column(String(64), nullable=False)
    row_count = Column(Integer, nullable=False)
    imported_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class MedicinePrice(Base):
    __tablename__ = "medicine_prices"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    medicine_id = Column(String(50), ForeignKey("medicines.id", ondelete="CASCADE"), index=True, nullable=False)
    pharmacy_name = Column(String(255), nullable=False)
    price = Column(Float, nullable=False)
    pack_size = Column(String(100), default="10 tablets", nullable=False)
    stock = Column(String(50), default="In Stock", nullable=False)
    source_url = Column(String(500), nullable=True)
    is_demo = Column(Boolean, default=True, nullable=False)  # Demonstrative data indicator
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    medicine = relationship("Medicine", back_populates="prices")


class MedicineAlternative(Base):
    __tablename__ = "medicine_alternatives"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    medicine_id = Column(String(50), ForeignKey("medicines.id", ondelete="CASCADE"), index=True, nullable=False)
    alternative_name = Column(String(255), nullable=False)
    manufacturer = Column(String(255), nullable=False)
    price = Column(Float, nullable=False)
    match_type = Column(String(255), default="Exact same active ingredient", nullable=False)
    is_demo = Column(Boolean, default=True, nullable=False)
    notes = Column(Text, nullable=True)

    medicine = relationship("Medicine", back_populates="alternatives")
