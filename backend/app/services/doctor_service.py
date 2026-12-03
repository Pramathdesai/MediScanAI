from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from fastapi import HTTPException, status
from backend.app.models.prescription import Prescription, PrescriptionMedicine
from backend.app.models.user import User, DoctorProfile
from backend.app.models.doctor import DoctorVerification
from backend.app.models.common import AuditEvent


class DoctorService:
    async def get_pending_reviews(self, db: AsyncSession, doctor_id: str) -> List[Dict[str, Any]]:
        # Fetch prescriptions that are analyzed or pending verification
        res = await db.execute(
            select(Prescription)
            .where(Prescription.status.in_(["analyzed", "needs_review", "pending"]))
            .order_by(Prescription.created_at.desc())
        )
        prescriptions = list(res.scalars().all())

        items = []
        for p in prescriptions:
            # Get patient info
            patient_res = await db.execute(select(User).where(User.id == p.patient_id))
            patient = patient_res.scalar_one_or_none()

            # Get medicines count
            med_res = await db.execute(select(func.count(PrescriptionMedicine.id)).where(PrescriptionMedicine.prescription_id == p.id))
            med_count = med_res.scalar() or 0

            items.append({
                "id": p.id,
                "patientId": p.patient_id,
                "patientName": patient.full_name if patient else "Patient",
                "date": p.prescription_date or p.created_at.strftime("%d %b %Y"),
                "status": "pending" if p.status != "verified" else "verified",
                "medicineCount": med_count,
                "imageUrl": f"/api/v1/prescriptions/{p.id}/original"
            })
        return items

    async def get_prescription_for_review(self, db: AsyncSession, prescription_id: str) -> Dict[str, Any]:
        res = await db.execute(select(Prescription).where(Prescription.id == prescription_id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

        patient_res = await db.execute(select(User).where(User.id == p.patient_id))
        patient = patient_res.scalar_one_or_none()

        med_res = await db.execute(select(PrescriptionMedicine).where(PrescriptionMedicine.prescription_id == p.id))
        medicines = list(med_res.scalars().all())

        med_list = []
        for m in medicines:
            med_list.append({
                "id": m.id,
                "name": m.verified_name or m.original_extracted_name,
                "genericName": m.generic_name or "",
                "purpose": "Prescription medication.",
                "composition": "",
                "precautions": [],
                "sideEffects": [],
                "dosage": m.verified_dosage or m.dosage,
                "frequency": m.verified_frequency or m.frequency,
                "timing": m.timing or "Morning",
                "instructions": m.verified_instructions or m.instructions,
                "confidence": int(m.confidence),
                "uncertainty_status": m.uncertainty_status,
                "verification_status": m.verification_status,
                "verified_name": m.verified_name,
                "verified_dosage": m.verified_dosage,
                "verified_frequency": m.verified_frequency,
                "verified_instructions": m.verified_instructions,
                "evidence": m.evidence
            })

        return {
            "id": p.id,
            "patientId": p.patient_id,
            "patientName": patient.full_name if patient else "Patient",
            "date": p.prescription_date or p.created_at.strftime("%d %b %Y"),
            "status": p.status,
            "medicineCount": len(medicines),
            "imageUrl": f"/api/v1/prescriptions/{p.id}/original",
            "medicines": med_list
        }

    async def correct_medicine_field(
        self,
        db: AsyncSession,
        prescription_id: str,
        medicine_id: str,
        doctor_id: str,
        corrections: Dict[str, Any]
    ) -> PrescriptionMedicine:
        res = await db.execute(
            select(PrescriptionMedicine).where(
                and_(
                    PrescriptionMedicine.id == medicine_id,
                    PrescriptionMedicine.prescription_id == prescription_id
                )
            )
        )
        med = res.scalar_one_or_none()
        if not med:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription medicine item not found.")

        # Preserve original extracted fields! Only update verified_* fields
        if "name" in corrections and corrections["name"]:
            med.verified_name = corrections["name"]
        if "dosage" in corrections and corrections["dosage"]:
            med.verified_dosage = corrections["dosage"]
        if "frequency" in corrections and corrections["frequency"]:
            med.verified_frequency = corrections["frequency"]
        if "instructions" in corrections and corrections["instructions"]:
            med.verified_instructions = corrections["instructions"]

        med.verification_status = "corrected"
        med.verified_by_doctor_id = doctor_id
        med.verified_at = datetime.now(timezone.utc)

        await db.commit()
        await db.refresh(med)
        return med

    async def verify_prescription(
        self,
        db: AsyncSession,
        prescription_id: str,
        doctor_id: str,
        decision: str = "verified",
        notes: Optional[str] = None
    ) -> Prescription:
        res = await db.execute(select(Prescription).where(Prescription.id == prescription_id))
        p = res.scalar_one_or_none()
        if not p:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

        p.status = "verified" if decision == "verified" else "needs_review"
        p.updated_at = datetime.now(timezone.utc)

        # Mark all medicine items as verified if decision is verified
        if decision == "verified":
            med_res = await db.execute(select(PrescriptionMedicine).where(PrescriptionMedicine.prescription_id == p.id))
            for m in med_res.scalars().all():
                m.verification_status = "verified"
                m.verified_by_doctor_id = doctor_id
                m.verified_at = datetime.now(timezone.utc)

        # Record verification record
        verification = DoctorVerification(
            prescription_id=p.id,
            doctor_id=doctor_id,
            decision=decision,
            review_notes=notes
        )
        db.add(verification)

        # Audit Event
        audit = AuditEvent(
            user_id=doctor_id,
            event_type="prescription_verified",
            resource_type="prescription",
            resource_id=p.id,
            metadata_json={"decision": decision, "notes": notes}
        )
        db.add(audit)

        await db.commit()
        await db.refresh(p)
        return p

    async def get_doctor_stats(self, db: AsyncSession, doctor_id: str) -> Dict[str, int]:
        total_patients_res = await db.execute(select(func.count(User.id)).where(User.role == "patient"))
        total_patients = total_patients_res.scalar() or 0

        pending_res = await db.execute(
            select(func.count(Prescription.id)).where(Prescription.status.in_(["analyzed", "needs_review", "pending"]))
        )
        pending_reviews = pending_res.scalar() or 0

        verified_res = await db.execute(
            select(func.count(Prescription.id)).where(Prescription.status == "verified")
        )
        verified = verified_res.scalar() or 0

        total_scans_res = await db.execute(select(func.count(Prescription.id)))
        today_scans = total_scans_res.scalar() or 0

        return {
            "totalPatients": total_patients,
            "pendingReviews": pending_reviews,
            "verified": verified,
            "todayScans": today_scans
        }


doctor_service = DoctorService()
