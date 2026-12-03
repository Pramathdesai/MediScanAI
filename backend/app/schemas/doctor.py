from typing import List, Optional
from pydantic import BaseModel
from backend.app.schemas.prescription import ExtractedMedicineResponse


class MedicineCorrectionRequest(BaseModel):
    name: Optional[str] = None
    dosage: Optional[str] = None
    frequency: Optional[str] = None
    instructions: Optional[str] = None
    uncertainty_status: Optional[str] = None


class VerificationDecisionRequest(BaseModel):
    decision: str = "verified"  # verified, flagged, needs_correction
    review_notes: Optional[str] = None


class DoctorReviewItemResponse(BaseModel):
    id: str
    patientId: str
    patientName: str
    date: str
    status: str
    medicineCount: int
    imageUrl: str
    medicines: List[ExtractedMedicineResponse] = []

    class Config:
        from_attributes = True


class DoctorStatsResponse(BaseModel):
    totalPatients: int
    pendingReviews: int
    verified: int
    todayScans: int
