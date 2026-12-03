import asyncio
import uuid
from typing import Dict, Any, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.models.common import ProcessingJob
from backend.app.models.prescription import Prescription, PrescriptionAnalysis, PrescriptionMedicine
from backend.app.services.storage_service import storage_service
from backend.app.services.ocr_service import PRESCRIPTION_OCR_VERSION, ocr_service
from backend.app.core.database import AsyncSessionLocal


class JobService:
    def __init__(self, session_maker=None):
        self.active_jobs: Dict[str, Dict[str, Any]] = {}
        self.session_maker = session_maker or AsyncSessionLocal

    async def create_job(self, db: AsyncSession, prescription_id: str) -> ProcessingJob:
        job_id = str(uuid.uuid4())
        job = ProcessingJob(
            id=job_id,
            job_type="prescription_analysis",
            resource_id=prescription_id,
            status="queued",
            progress=10,
            current_step="Prescription queued for OCR processing...",
            result_json={}
        )
        db.add(job)
        await db.commit()
        await db.refresh(job)

        self.active_jobs[job_id] = {
            "job_id": job_id,
            "prescription_id": prescription_id,
            "status": "queued",
            "progress": 10,
            "current_step": "Prescription queued...",
            "result": None,
            "error": None
        }
        return job

    async def get_job_status(self, db: AsyncSession, job_id: str) -> Optional[Dict[str, Any]]:
        if job_id in self.active_jobs:
            return self.active_jobs[job_id]

        # Check DB
        res = await db.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))
        job = res.scalar_one_or_none()
        if job:
            return {
                "job_id": job.id,
                "prescription_id": job.resource_id,
                "status": job.status,
                "progress": job.progress,
                "current_step": job.current_step,
                "result": job.result_json,
                "error": job.error_message
            }
        return None

    async def run_analysis_pipeline(self, job_id: str, prescription_id: str):
        """
        Runs the multi-stage asynchronous OCR and structured extraction pipeline.
        Updates job status progressively.
        """
        async with self.session_maker() as session:
            try:
                # Stage 1: Load prescription
                self.update_job(job_id, "processing", 20, "Loading prescription document...")
                res = await session.execute(select(Prescription).where(Prescription.id == prescription_id))
                prescription = res.scalar_one_or_none()
                if not prescription:
                    self.update_job(job_id, "failed", 100, "Prescription not found.", error="Prescription record missing")
                    return

                prescription.status = "processing"
                await session.commit()

                # Stage 2: OCR detection
                self.update_job(job_id, "processing", 40, "Detecting text with OCR engine...")
                await asyncio.sleep(0.5)  # Smooth transition for async clients
                file_path = storage_service.get_file_path(prescription.storage_key)
                if not file_path:
                    raise FileNotFoundError(f"Image file not found for storage key {prescription.storage_key}")

                raw_text, ocr_engine = ocr_service.extract_text(file_path)

                # Stage 3: Keep OCR output as literal scan text; do not infer medicine identities.
                self.update_job(job_id, "processing", 65, "Preparing OCR text for review...")
                parsed = ocr_service.parse_prescription_text(
                    raw_text,
                    ocr_engine=ocr_engine,
                )

                prescription.doctor_name = parsed["doctor_name"]
                prescription.prescription_date = parsed["prescription_date"]

                self.update_job(job_id, "processing", 80, "Saving OCR text for review...")
                
                # Create PrescriptionAnalysis
                analysis = PrescriptionAnalysis(
                    id=str(uuid.uuid4()),
                    prescription_id=prescription.id,
                    pipeline_version=PRESCRIPTION_OCR_VERSION,
                    raw_ocr_text=raw_text,
                    ocr_engine=ocr_engine,
                    structured_extraction=parsed,
                    warnings=parsed.get("warnings", []),
                    analysis_status="needs_review"
                )
                session.add(analysis)

                # Create PrescriptionMedicine items
                extracted_medicines_json = []
                for m in parsed["medicines"]:
                    pm = PrescriptionMedicine(
                        id=str(uuid.uuid4()),
                        prescription_id=prescription.id,
                        medicine_catalog_id=m.get("catalog_id"),
                        original_extracted_name=m["name"],
                        brand_name=m["name"],
                        generic_name=m["genericName"],
                        dosage=m["dosage"],
                        frequency=m["frequency"],
                        timing=m["timing"],
                        instructions=m["instructions"],
                        confidence=float(m["confidence"]),
                        uncertainty_status=m.get("uncertainty_status", "low"),
                        evidence=m.get("evidence", {}),
                        verification_status="pending"
                    )
                    session.add(pm)
                    extracted_medicines_json.append({
                        "id": pm.id,
                        "name": pm.original_extracted_name,
                        "genericName": pm.generic_name or "",
                        "purpose": m.get("purpose", "Prescription medicine"),
                        "composition": m.get("composition", ""),
                        "precautions": m.get("precautions", []),
                        "sideEffects": m.get("sideEffects", []),
                        "dosage": pm.dosage,
                        "frequency": pm.frequency,
                        "timing": pm.timing,
                        "instructions": pm.instructions,
                        "confidence": int(pm.confidence),
                        "uncertainty_status": pm.uncertainty_status,
                        "evidence": pm.evidence,
                        "verification_status": "pending"
                    })

                prescription.status = "needs_review"
                await session.commit()

                # Stage 5: Finalizing
                self.update_job(
                    job_id,
                    "completed",
                    100,
                    "Finalizing analysis results...",
                    result={
                        "id": prescription.id,
                        "patientId": prescription.patient_id,
                        "doctorId": None,
                        "doctorName": prescription.doctor_name,
                        "date": prescription.prescription_date,
                        "status": "needs_review",
                        "imageUrl": f"/api/v1/prescriptions/{prescription.id}/original",
                        "medicines": extracted_medicines_json,
                        "warnings": parsed.get("warnings", [])
                    }
                )

                # Update DB job record
                job_res = await session.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))
                db_job = job_res.scalar_one_or_none()
                if db_job:
                    db_job.status = "completed"
                    db_job.progress = 100
                    db_job.current_step = "Analysis completed."
                    db_job.result_json = self.active_jobs[job_id]["result"]
                    await session.commit()

            except Exception as e:
                await session.rollback()
                self.update_job(job_id, "failed", 100, "Analysis failed.", error=str(e))
                job_res = await session.execute(select(ProcessingJob).where(ProcessingJob.id == job_id))
                db_job = job_res.scalar_one_or_none()
                if db_job:
                    db_job.status = "failed"
                    db_job.error_message = str(e)
                    await session.commit()

    def update_job(self, job_id: str, status: str, progress: int, step: str, result: Any = None, error: Any = None):
        if job_id in self.active_jobs:
            self.active_jobs[job_id]["status"] = status
            self.active_jobs[job_id]["progress"] = progress
            self.active_jobs[job_id]["current_step"] = step
            if result:
                self.active_jobs[job_id]["result"] = result
            if error:
                self.active_jobs[job_id]["error"] = error


job_service = JobService()
