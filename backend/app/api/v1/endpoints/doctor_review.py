from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.schemas.doctor import (
    MedicineCorrectionRequest,
    VerificationDecisionRequest,
    DoctorReviewItemResponse,
    DoctorStatsResponse,
)
from backend.app.schemas.prescription import ExtractedMedicineResponse
from backend.app.models.user import User
from backend.app.services.doctor_service import doctor_service
from backend.app.api.v1.deps import get_current_doctor, get_current_verified_doctor

router = APIRouter()


@router.get("/reviews", response_model=List[DoctorReviewItemResponse])
async def list_pending_reviews(
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    items = await doctor_service.get_pending_reviews(db, doctor_user.id)
    return [DoctorReviewItemResponse(**item) for item in items]


@router.get("/reviews/{prescription_id}", response_model=DoctorReviewItemResponse)
async def get_review_detail(
    prescription_id: str,
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    item = await doctor_service.get_prescription_for_review(db, prescription_id)
    return DoctorReviewItemResponse(**item)


@router.patch("/reviews/{prescription_id}/medicines/{medicine_id}")
async def correct_medicine(
    prescription_id: str,
    medicine_id: str,
    req: MedicineCorrectionRequest,
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    corrections = req.model_dump(exclude_unset=True)
    med = await doctor_service.correct_medicine_field(
        db, prescription_id, medicine_id, doctor_user.id, corrections
    )
    return {
        "status": "success",
        "message": "Medicine values corrected and saved.",
        "medicine_id": med.id,
        "verified_name": med.verified_name,
        "verified_dosage": med.verified_dosage,
        "verified_frequency": med.verified_frequency,
        "verified_instructions": med.verified_instructions
    }


@router.post("/reviews/{prescription_id}/verify")
async def verify_prescription(
    prescription_id: str,
    req: VerificationDecisionRequest,
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    p = await doctor_service.verify_prescription(
        db, prescription_id, doctor_user.id, decision=req.decision, notes=req.review_notes
    )
    return {
        "status": "success",
        "message": "Prescription successfully verified and decision audited.",
        "prescription_id": p.id,
        "new_status": p.status
    }


@router.post("/reviews/{prescription_id}/flag")
async def flag_prescription(
    prescription_id: str,
    req: VerificationDecisionRequest,
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    p = await doctor_service.verify_prescription(
        db, prescription_id, doctor_user.id, decision="flagged", notes=req.review_notes or "Flagged by reviewer"
    )
    return {
        "status": "success",
        "message": "Prescription flagged for further investigation.",
        "prescription_id": p.id,
        "new_status": p.status
    }


@router.get("/stats", response_model=DoctorStatsResponse)
async def get_doctor_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    stats = await doctor_service.get_doctor_stats(db, doctor_user.id)
    return DoctorStatsResponse(**stats)
