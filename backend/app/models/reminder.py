import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class MedicationReminder(Base):
    __tablename__ = "medication_reminders"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    patient_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    prescription_medicine_id = Column(String(36), ForeignKey("prescription_medicines.id", ondelete="SET NULL"), nullable=True)
    medicine_id = Column(String(50), ForeignKey("medicines.id", ondelete="SET NULL"), nullable=True)
    medicine_name = Column(String(255), nullable=False)
    dosage = Column(String(100), nullable=False, default="1 tablet")
    scheduled_time = Column(String(50), nullable=False)  # e.g. "08:00 AM" or "08:00"
    frequency = Column(String(100), nullable=False, default="Daily")
    timezone = Column(String(100), default="UTC", nullable=False)
    start_date = Column(String(50), nullable=True)
    end_date = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    notification_preference = Column(String(50), default="in_app", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)

    patient = relationship("User", back_populates="reminders")
    dose_events = relationship("MedicationDoseEvent", back_populates="reminder", cascade="all, delete-orphan")


class MedicationDoseEvent(Base):
    __tablename__ = "medication_dose_events"
    __table_args__ = (
        UniqueConstraint("reminder_id", "scheduled_date", name="uq_reminder_scheduled_date"),
    )

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    reminder_id = Column(String(36), ForeignKey("medication_reminders.id", ondelete="CASCADE"), index=True, nullable=False)
    scheduled_date = Column(String(50), nullable=False)  # e.g. "2026-10-14"
    status = Column(String(50), nullable=False, default="taken")  # taken, skipped, missed, pending
    action_timestamp = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

    reminder = relationship("MedicationReminder", back_populates="dose_events")
