from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class ExtractedMedicineResponse(BaseModel):
    id: str
    name: str
    genericName: str
    purpose: str = "Prescription medication."
    composition: str = ""
    precautions: List[str] = []
    sideEffects: List[str] = []
    dosage: str = "1 tablet"
    frequency: str = "Once daily"
    timing: str = "Morning"
    instructions: str = "After meals"
    confidence: int = 90
    uncertainty_status: str = "low"
    evidence: Optional[Dict[str, Any]] = None
    verification_status: str = "pending"  # pending, verified, corrected, flagged
    verified_name: Optional[str] = None
    verified_dosage: Optional[str] = None
    verified_frequency: Optional[str] = None
    verified_instructions: Optional[str] = None

    class Config:
        from_attributes = True


class PrescriptionResponse(BaseModel):
    id: str
    patientId: str
    doctorId: Optional[str] = None
    doctorName: str
    date: str
    status: str  # analyzed, verified, pending, queued, failed
    imageUrl: str
    medicines: List[ExtractedMedicineResponse] = []
    warnings: List[str] = []

    class Config:
        from_attributes = True


class AnalysisJobResponse(BaseModel):
    job_id: str
    prescription_id: str
    status: str  # queued, processing, completed, needs_review, failed
    progress: int  # 0 to 100
    current_step: str
    result: Optional[PrescriptionResponse] = None
    error: Optional[str] = None
