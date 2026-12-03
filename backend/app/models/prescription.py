import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Text, JSON
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    uploading_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    storage_key = Column(String(255), nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_size = Column(Integer, nullable=False)
    mime_type = Column(String(100), nullable=False)
    prescription_date = Column(String(50), nullable=True)
    doctor_name = Column(String(255), nullable=True, default="Dr. Not Specified")
    status = Column(String(50), default="queued", nullable=False)  # queued, processing, needs_review, completed, verified, failed
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    # Relationships
    patient = relationship("User", foreign_keys=[patient_id], back_populates="prescriptions")
    analysis = relationship("PrescriptionAnalysis", back_populates="prescription", uselist=False, cascade="all, delete-orphan")
    medicines = relationship("PrescriptionMedicine", back_populates="prescription", cascade="all, delete-orphan")


class PrescriptionAnalysis(Base):
    __tablename__ = "prescription_analyses"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="CASCADE"), unique=True, index=True, nullable=False)
    pipeline_version = Column(String(50), default="1.0.0", nullable=False)
    raw_ocr_text = Column(Text, nullable=True)
    ocr_engine = Column(String(50), default="auto", nullable=False)
    structured_extraction = Column(JSON, default=dict, nullable=False)
    warnings = Column(JSON, default=list, nullable=False)
    analysis_status = Column(String(50), default="completed", nullable=False)  # queued, processing, completed, needs_review, failed
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    error_details = Column(Text, nullable=True)

    prescription = relationship("Prescription", back_populates="analysis")


class PrescriptionMedicine(Base):
    __tablename__ = "prescription_medicines"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    prescription_id = Column(String(36), ForeignKey("prescriptions.id", ondelete="CASCADE"), index=True, nullable=False)
    medicine_catalog_id = Column(String(50), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True)
    
    # Extracted fields
    original_extracted_name = Column(String(255), nullable=False)
    brand_name = Column(String(255), nullable=True)
    generic_name = Column(String(255), nullable=True)
    strength = Column(String(100), nullable=True)
    dosage = Column(String(100), nullable=True, default="1 tablet")
    frequency = Column(String(100), nullable=True, default="Once daily")
    route = Column(String(100), nullable=True)
    duration = Column(String(100), nullable=True)
    timing = Column(String(100), nullable=True, default="Morning")
    instructions = Column(String(255), nullable=True, default="After meals")
    confidence = Column(Float, default=90.0, nullable=False)  # 0 to 100 percentage
    uncertainty_status = Column(String(50), default="low", nullable=False)  # low, medium, high, ambiguous, unreadable
    evidence = Column(JSON, default=dict, nullable=False)  # {line, bbox, raw_text}
    
    # Doctor verification fields
    verification_status = Column(String(50), default="pending", nullable=False)  # pending, verified, corrected, flagged
    verified_name = Column(String(255), nullable=True)
    verified_dosage = Column(String(100), nullable=True)
    verified_frequency = Column(String(100), nullable=True)
    verified_instructions = Column(String(255), nullable=True)
    verified_by_doctor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    verified_at = Column(DateTime(timezone=True), nullable=True)

    prescription = relationship("Prescription", back_populates="medicines")
    catalog_medicine = relationship("Medicine", back_populates="prescription_medicines")
