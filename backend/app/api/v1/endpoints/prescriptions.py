import asyncio
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload
from backend.app.core.database import get_db
from backend.app.schemas.prescription import (
    PrescriptionResponse,
    ExtractedMedicineResponse,
    AnalysisJobResponse,
)
from backend.app.models.prescription import Prescription, PrescriptionMedicine, PrescriptionAnalysis
from backend.app.models.user import User
from backend.app.services.storage_service import storage_service
from backend.app.services.job_service import job_service
from backend.app.services.ocr_service import PRESCRIPTION_OCR_VERSION, OCRService, ocr_service
from backend.app.api.v1.deps import get_current_user

router = APIRouter()


def _extracted_medicine_name(medicine: PrescriptionMedicine) -> str:
    if medicine.verified_name and medicine.verified_name.strip():
        return medicine.verified_name.strip()

    matched_line = (medicine.evidence or {}).get("matched_line")
    if isinstance(matched_line, str):
        name_from_scan = OCRService._extract_prescription_name(matched_line)
        if name_from_scan:
            return name_from_scan
        return "Medicine name unreadable - check the original prescription"

    return (
        (medicine.original_extracted_name or "").strip()
        or "Medicine name unreadable - check the original prescription"
    )


@router.post("", response_model=PrescriptionResponse)
@router.post("/", response_model=PrescriptionResponse, include_in_schema=False)
async def upload_prescription(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    storage_key, original_filename, file_size, mime_type = await storage_service.save_prescription_file(file)

    prescription = Prescription(
        patient_id=current_user.id,
        uploading_user_id=current_user.id,
        storage_key=storage_key,
        original_filename=original_filename,
        file_size=file_size,
        mime_type=mime_type,
        doctor_name="Dr. Processing",
        status="queued"
    )
    db.add(prescription)
    await db.commit()
    await db.refresh(prescription)

    return PrescriptionResponse(
        id=prescription.id,
        patientId=prescription.patient_id,
        doctorId=None,
        doctorName=prescription.doctor_name,
        date=prescription.created_at.strftime("%d %b %Y"),
        status=prescription.status,
        imageUrl=f"/api/v1/prescriptions/{prescription.id}/original",
        medicines=[],
        warnings=[]
    )


@router.post("/{prescription_id}/analyze", response_model=AnalysisJobResponse)
async def analyze_prescription(
    prescription_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(select(Prescription).where(Prescription.id == prescription_id))
    prescription = res.scalar_one_or_none()
    if not prescription:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    # Authorization check
    if current_user.role == "patient" and prescription.patient_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to prescription.")

    # Create job record
    job = await job_service.create_job(db, prescription.id)

    # Dispatch asynchronous background task
    background_tasks.add_task(job_service.run_analysis_pipeline, job.id, prescription.id)

    return AnalysisJobResponse(
        job_id=job.id,
        prescription_id=prescription.id,
        status="queued",
        progress=10,
        current_step="Queued for analysis..."
    )


@router.get("/jobs/{job_id}", response_model=AnalysisJobResponse)
async def get_job_status(
    job_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    status_data = await job_service.get_job_status(db, job_id)
    if not status_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis job not found.")

    res_prescription = None
    if status_data.get("result"):
        raw_res = status_data["result"]
        res_prescription = PrescriptionResponse(
            id=raw_res["id"],
            patientId=raw_res["patientId"],
            doctorId=raw_res.get("doctorId"),
            doctorName=raw_res["doctorName"],
            date=raw_res["date"],
            status=raw_res["status"],
            imageUrl=raw_res["imageUrl"],
            medicines=[ExtractedMedicineResponse(**m) for m in raw_res.get("medicines", [])],
            warnings=raw_res.get("warnings", [])
        )

    return AnalysisJobResponse(
        job_id=status_data["job_id"],
        prescription_id=status_data["prescription_id"],
        status=status_data["status"],
        progress=status_data["progress"],
        current_step=status_data["current_step"],
        result=res_prescription,
        error=status_data.get("error")
    )


@router.get("", response_model=List[PrescriptionResponse])
@router.get("/", response_model=List[PrescriptionResponse], include_in_schema=False)
async def list_prescriptions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Patients see their own prescriptions; doctors see all shared/pending
    query = select(Prescription).options(selectinload(Prescription.analysis))
    if current_user.role == "patient":
        query = query.where(Prescription.patient_id == current_user.id)
    query = query.order_by(Prescription.created_at.desc())

    res = await db.execute(query)
    prescriptions = list(res.scalars().all())

    results = []
    for p in prescriptions:
        med_res = await db.execute(select(PrescriptionMedicine).where(PrescriptionMedicine.prescription_id == p.id))
        meds = list(med_res.scalars().all())
        med_list = []
        for m in meds:
            med_list.append(ExtractedMedicineResponse(
                id=m.id,
                name=_extracted_medicine_name(m),
                genericName=m.generic_name or "",
                purpose="Prescription medicine",
                composition="",
                precautions=[],
                sideEffects=[],
                dosage=m.verified_dosage or m.dosage,
                frequency=m.verified_frequency or m.frequency,
                timing=m.timing or "Morning",
                instructions=m.verified_instructions or m.instructions,
                confidence=int(m.confidence),
                uncertainty_status=m.uncertainty_status,
                evidence=m.evidence,
                verification_status=m.verification_status,
                verified_name=m.verified_name,
                verified_dosage=m.verified_dosage,
                verified_frequency=m.verified_frequency,
                verified_instructions=m.verified_instructions
            ))

        results.append(PrescriptionResponse(
            id=p.id,
            patientId=p.patient_id,
            doctorId=None,
            doctorName=p.doctor_name or "Dr. Not Specified",
            date=p.prescription_date or p.created_at.strftime("%d %b %Y"),
            status=p.status,
            imageUrl=f"/api/v1/prescriptions/{p.id}/original",
            medicines=med_list,
            warnings=p.analysis.warnings if p.analysis else []
        ))
    return results


@router.get("/{prescription_id}", response_model=PrescriptionResponse)
async def get_prescription(
    prescription_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(Prescription)
        .options(selectinload(Prescription.analysis))
        .where(Prescription.id == prescription_id)
    )
    p = res.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription not found.")

    if current_user.role == "patient" and p.patient_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")

    if p.analysis and p.analysis.pipeline_version != PRESCRIPTION_OCR_VERSION:
        file_path = storage_service.get_file_path(p.storage_key)
        if file_path:
            refreshed_text, refreshed_engine = ocr_service.extract_text(file_path)
            if refreshed_text.strip() and refreshed_engine != "unavailable":
                refreshed = ocr_service.parse_prescription_text(
                    refreshed_text,
                    ocr_engine=refreshed_engine,
                )
                p.analysis.pipeline_version = PRESCRIPTION_OCR_VERSION
                p.analysis.raw_ocr_text = refreshed_text
                p.analysis.ocr_engine = refreshed_engine
                p.analysis.structured_extraction = refreshed
                p.analysis.warnings = refreshed.get("warnings", [])
                await db.commit()

    if p.analysis and p.analysis.raw_ocr_text:
        parsed = ocr_service.parse_prescription_text(
            p.analysis.raw_ocr_text,
            ocr_engine=p.analysis.ocr_engine,
        )
        med_list = [
            ExtractedMedicineResponse(
                id=f"{p.id}-{line['id']}",
                name=line["name"],
                genericName="",
                purpose="",
                composition="",
                precautions=[],
                sideEffects=[],
                dosage="",
                frequency="",
                timing="",
                instructions="",
                confidence=0,
                uncertainty_status="ocr_only",
                evidence=line["evidence"],
                verification_status="pending",
            )
            for line in parsed["medicines"]
        ]
        warnings = parsed["warnings"]
    else:
        med_res = await db.execute(
            select(PrescriptionMedicine).where(PrescriptionMedicine.prescription_id == p.id)
        )
        meds = list(med_res.scalars().all())
        med_list = [
            ExtractedMedicineResponse(
                id=m.id,
                name=_extracted_medicine_name(m),
                genericName="",
                purpose="",
                composition="",
                precautions=[],
                sideEffects=[],
                dosage="",
                frequency="",
                timing="",
                instructions="",
                confidence=0,
                uncertainty_status="ocr_only",
                evidence=m.evidence,
                verification_status=m.verification_status,
            )
            for m in meds
        ]
        warnings = p.analysis.warnings if p.analysis else []

    return PrescriptionResponse(
        id=p.id,
        patientId=p.patient_id,
        doctorId=None,
        doctorName=p.doctor_name or "Dr. Not Specified",
        date=p.prescription_date or p.created_at.strftime("%d %b %Y"),
        status=p.status,
        imageUrl=f"/api/v1/prescriptions/{p.id}/original",
        medicines=med_list,
        warnings=warnings
    )


@router.get("/{prescription_id}/original")
async def get_original_prescription_image(
    prescription_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    res = await db.execute(select(Prescription).where(Prescription.id == prescription_id))
    p = res.scalar_one_or_none()
    if not p:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Prescription file not found.")

    # Authorization: Patient can only view their own; Doctor can view
    if current_user and current_user.role == "patient" and p.patient_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to prescription document.")

    file_path = storage_service.get_file_path(p.storage_key)
    if not file_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored file could not be located on disk.")

    return FileResponse(file_path, media_type=p.mime_type)
