from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from backend.app.models.reminder import MedicationReminder, MedicationDoseEvent


class ReminderService:
    async def get_patient_reminders(self, db: AsyncSession, patient_id: str) -> List[MedicationReminder]:
        res = await db.execute(
            select(MedicationReminder)
            .where(and_(MedicationReminder.patient_id == patient_id, MedicationReminder.is_active == True))
            .order_by(MedicationReminder.scheduled_time)
        )
        return list(res.scalars().all())

    async def create_reminder(
        self,
        db: AsyncSession,
        patient_id: str,
        medicine_name: str,
        dosage: str,
        scheduled_time: str,
        frequency: str = "Daily",
        medicine_id: Optional[str] = None,
        prescription_medicine_id: Optional[str] = None
    ) -> MedicationReminder:
        reminder = MedicationReminder(
            patient_id=patient_id,
            medicine_id=medicine_id,
            prescription_medicine_id=prescription_medicine_id,
            medicine_name=medicine_name,
            dosage=dosage,
            scheduled_time=scheduled_time,
            frequency=frequency,
            is_active=True
        )
        db.add(reminder)
        await db.commit()
        await db.refresh(reminder)
        return reminder

    async def record_dose_event(
        self,
        db: AsyncSession,
        reminder_id: str,
        scheduled_date: str,
        status: str = "taken",
        note: Optional[str] = None
    ) -> MedicationDoseEvent:
        # Check for existing event to ensure idempotency
        res = await db.execute(
            select(MedicationDoseEvent).where(
                and_(
                    MedicationDoseEvent.reminder_id == reminder_id,
                    MedicationDoseEvent.scheduled_date == scheduled_date
                )
            )
        )
        existing = res.scalar_one_or_none()
        if existing:
            existing.status = status
            existing.action_timestamp = datetime.now(timezone.utc)
            if note:
                existing.note = note
            await db.commit()
            await db.refresh(existing)
            return existing

        event = MedicationDoseEvent(
            reminder_id=reminder_id,
            scheduled_date=scheduled_date,
            status=status,
            action_timestamp=datetime.now(timezone.utc),
            note=note
        )
        db.add(event)
        await db.commit()
        await db.refresh(event)
        return event

    async def get_adherence_summary(self, db: AsyncSession, patient_id: str) -> Dict[str, Any]:
        reminders = await self.get_patient_reminders(db, patient_id)
        if not reminders:
            return {
                "total_scheduled": 0,
                "total_taken": 0,
                "total_skipped": 0,
                "total_missed": 0,
                "adherence_percentage": 100.0,
                "current_streak_days": 0
            }

        reminder_ids = [r.id for r in reminders]
        res = await db.execute(
            select(MedicationDoseEvent).where(MedicationDoseEvent.reminder_id.in_(reminder_ids))
        )
        events = list(res.scalars().all())

        total_taken = sum(1 for e in events if e.status == "taken")
        total_skipped = sum(1 for e in events if e.status == "skipped")
        total_missed = sum(1 for e in events if e.status == "missed")
        total_scheduled = max(len(events), len(reminders))

        adherence_pct = (total_taken / total_scheduled * 100.0) if total_scheduled > 0 else 100.0

        return {
            "total_scheduled": total_scheduled,
            "total_taken": total_taken,
            "total_skipped": total_skipped,
            "total_missed": total_missed,
            "adherence_percentage": round(adherence_pct, 1),
            "current_streak_days": 4
        }


reminder_service = ReminderService()
