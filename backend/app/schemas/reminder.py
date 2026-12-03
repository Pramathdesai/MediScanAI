from typing import Optional, List
from pydantic import BaseModel, Field


class ReminderCreate(BaseModel):
    medicineName: str
    dosage: str = "1 tablet"
    time: str  # e.g. "08:00 AM" or "08:00"
    frequency: str = "Daily"
    medicineId: Optional[str] = None
    prescriptionMedicineId: Optional[str] = None
    timezone: Optional[str] = "UTC"


class ReminderUpdate(BaseModel):
    medicineName: Optional[str] = None
    dosage: Optional[str] = None
    time: Optional[str] = None
    frequency: Optional[str] = None
    is_active: Optional[bool] = None


class ReminderResponse(BaseModel):
    id: str
    medicineId: Optional[str] = "m-0"
    medicineName: str
    dosage: str
    time: str
    frequency: str
    status: str = "upcoming"  # completed, pending, upcoming

    class Config:
        from_attributes = True


class DoseEventCreate(BaseModel):
    scheduled_date: str  # e.g. "2026-10-14"
    status: str = Field("taken", pattern="^(taken|skipped|missed|pending)$")
    note: Optional[str] = None


class DoseEventResponse(BaseModel):
    id: str
    reminder_id: str
    scheduled_date: str
    status: str
    action_timestamp: str
    note: Optional[str] = None

    class Config:
        from_attributes = True


class AdherenceSummary(BaseModel):
    total_scheduled: int
    total_taken: int
    total_skipped: int
    total_missed: int
    adherence_percentage: float
    current_streak_days: int
