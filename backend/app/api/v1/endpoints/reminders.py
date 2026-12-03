from typing import List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from backend.app.core.database import get_db
from backend.app.schemas.reminder import (
    ReminderCreate,
    ReminderUpdate,
    ReminderResponse,
    DoseEventCreate,
    DoseEventResponse,
    AdherenceSummary,
)
from backend.app.models.reminder import MedicationReminder, MedicationDoseEvent
from backend.app.models.user import User
from backend.app.services.reminder_service import reminder_service
from backend.app.api.v1.deps import get_current_user

router = APIRouter()


@router.get("", response_model=List[ReminderResponse])
@router.get("/", response_model=List[ReminderResponse], include_in_schema=False)
async def list_reminders(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    reminders = await reminder_service.get_patient_reminders(db, current_user.id)
    
    if not reminders and current_user.email == "anil.kumar@example.com":
        r1 = await reminder_service.create_reminder(
            db, current_user.id, "Metformin 500 mg", "1 tablet", "08:00 AM", "Daily", medicine_id="m-1"
        )
        r2 = await reminder_service.create_reminder(
            db, current_user.id, "Paracetamol 650 mg", "1 tablet", "01:00 PM", "As needed", medicine_id="m-3"
        )
        r3 = await reminder_service.create_reminder(
            db, current_user.id, "Atorvastatin 10 mg", "1 tablet", "08:00 PM", "Daily", medicine_id="m-2"
        )
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        await reminder_service.record_dose_event(db, r1.id, today, "taken")
        reminders = [r1, r2, r3]

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    results = []
    for r in reminders:
        # Check today's dose event
        ev_res = await db.execute(
            select(MedicationDoseEvent).where(
                and_(
                    MedicationDoseEvent.reminder_id == r.id,
                    MedicationDoseEvent.scheduled_date == today
                )
            )
        )
        ev = ev_res.scalar_one_or_none()
        st = "completed" if (ev and ev.status == "taken") else "pending" if (r.scheduled_time.startswith("01") or r.scheduled_time.startswith("13")) else "upcoming"

        results.append(ReminderResponse(
            id=r.id,
            medicineId=r.medicine_id or "m-0",
            medicineName=r.medicine_name,
            dosage=r.dosage,
            time=r.scheduled_time,
            frequency=r.frequency,
            status=st
        ))
    return results


@router.post("", response_model=ReminderResponse)
@router.post("/", response_model=ReminderResponse, include_in_schema=False)
async def create_reminder(
    req: ReminderCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    reminder = await reminder_service.create_reminder(
        db=db,
        patient_id=current_user.id,
        medicine_name=req.medicineName,
        dosage=req.dosage,
        scheduled_time=req.time,
        frequency=req.frequency,
        medicine_id=req.medicineId,
        prescription_medicine_id=req.prescriptionMedicineId
    )
    return ReminderResponse(
        id=reminder.id,
        medicineId=reminder.medicine_id or "m-0",
        medicineName=reminder.medicine_name,
        dosage=reminder.dosage,
        time=reminder.scheduled_time,
        frequency=reminder.frequency,
        status="upcoming"
    )


@router.patch("/{reminder_id}", response_model=ReminderResponse)
async def update_reminder(
    reminder_id: str,
    req: ReminderUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(MedicationReminder).where(
            and_(
                MedicationReminder.id == reminder_id,
                MedicationReminder.patient_id == current_user.id
            )
        )
    )
    reminder = res.scalar_one_or_none()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    if req.medicineName is not None:
        reminder.medicine_name = req.medicineName
    if req.dosage is not None:
        reminder.dosage = req.dosage
    if req.time is not None:
        reminder.scheduled_time = req.time
    if req.frequency is not None:
        reminder.frequency = req.frequency
    if req.is_active is not None:
        reminder.is_active = req.is_active

    await db.commit()
    await db.refresh(reminder)

    return ReminderResponse(
        id=reminder.id,
        medicineId=reminder.medicine_id or "m-0",
        medicineName=reminder.medicine_name,
        dosage=reminder.dosage,
        time=reminder.scheduled_time,
        frequency=reminder.frequency,
        status="upcoming"
    )


@router.delete("/{reminder_id}")
async def delete_reminder(
    reminder_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(MedicationReminder).where(
            and_(
                MedicationReminder.id == reminder_id,
                MedicationReminder.patient_id == current_user.id
            )
        )
    )
    reminder = res.scalar_one_or_none()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    reminder.is_active = False
    await db.commit()
    return {"status": "success", "message": "Reminder removed."}


@router.post("/{reminder_id}/events", response_model=DoseEventResponse)
async def mark_dose_event(
    reminder_id: str,
    req: DoseEventCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Check ownership
    res = await db.execute(
        select(MedicationReminder).where(
            and_(
                MedicationReminder.id == reminder_id,
                MedicationReminder.patient_id == current_user.id
            )
        )
    )
    reminder = res.scalar_one_or_none()
    if not reminder:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reminder not found.")

    event = await reminder_service.record_dose_event(
        db=db,
        reminder_id=reminder.id,
        scheduled_date=req.scheduled_date,
        status=req.status,
        note=req.note
    )

    return DoseEventResponse(
        id=event.id,
        reminder_id=event.reminder_id,
        scheduled_date=event.scheduled_date,
        status=event.status,
        action_timestamp=event.action_timestamp.isoformat(),
        note=event.note
    )


@router.get("/adherence/summary", response_model=AdherenceSummary)
async def get_adherence_summary(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    data = await reminder_service.get_adherence_summary(db, current_user.id)
    return AdherenceSummary(**data)
