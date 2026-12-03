from typing import Optional, Tuple
from datetime import datetime, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from fastapi import HTTPException, status
from backend.app.models.user import User, RefreshSession, PatientProfile, DoctorProfile
from backend.app.models.reminder import MedicationReminder, MedicationDoseEvent
from backend.app.models.prescription import Prescription, PrescriptionMedicine
from backend.app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    generate_refresh_token,
    hash_refresh_token,
    decode_access_token
)
from backend.app.core.config import settings


class AuthService:
    async def seed_demo_accounts_if_empty(self, db: AsyncSession):
        patient_result = await db.execute(
            select(User).where(User.email == "anil.kumar@example.com")
        )
        patient = patient_result.scalar_one_or_none()
        if not patient:
            patient = User(
                id="p-1",
                email="anil.kumar@example.com",
                full_name="Anil Kumar",
                password_hash=hash_password("Patient@123"),
                role="patient",
                is_active=True,
                is_verified=True,
                avatar_url="https://i.pravatar.cc/150?u=p-1",
            )
            db.add(patient)
            db.add(PatientProfile(
                user_id=patient.id,
                age=68,
                phone="+91 98765 43210",
                emergency_contact="+91 98765 43211",
                accessibility_preferences={"highContrast": False, "textSize": "normal"},
            ))

        doctor_result = await db.execute(
            select(User).where(User.email == "dr.patel@mediscan.ai")
        )
        doctor = doctor_result.scalar_one_or_none()
        if not doctor:
            doctor = User(
                id="d-1",
                email="dr.patel@mediscan.ai",
                full_name="Dr. Rahul Patel",
                password_hash=hash_password("Doctor@123"),
                role="doctor",
                is_active=True,
                is_verified=True,
                avatar_url="https://i.pravatar.cc/150?u=d-1",
            )
            db.add(doctor)
            db.add(DoctorProfile(
                user_id=doctor.id,
                specialization="General Physician",
                registration_number="MCI-2018-98421",
                clinic="City Health Clinic",
                is_verified=True,
                practice_details={"clinic_hours": "9am-5pm"},
            ))

        reminders_result = await db.execute(
            select(MedicationReminder).where(MedicationReminder.patient_id == "p-1")
        )
        if not reminders_result.first():
            reminders = [
                MedicationReminder(
                    id="rem-1",
                    patient_id="p-1",
                    medicine_name="Metformin 500 mg",
                    dosage="1 tablet",
                    scheduled_time="08:00 AM",
                    frequency="Daily",
                    is_active=True,
                ),
                MedicationReminder(
                    id="rem-2",
                    patient_id="p-1",
                    medicine_name="Paracetamol 650 mg",
                    dosage="1 tablet",
                    scheduled_time="01:00 PM",
                    frequency="As needed",
                    is_active=True,
                ),
                MedicationReminder(
                    id="rem-3",
                    patient_id="p-1",
                    medicine_name="Atorvastatin 10 mg",
                    dosage="1 tablet",
                    scheduled_time="08:00 PM",
                    frequency="Daily",
                    is_active=True,
                ),
            ]
            db.add_all(reminders)
            await db.flush()
            db.add(MedicationDoseEvent(
                reminder_id="rem-1",
                scheduled_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
                status="taken",
            ))

        prescription_result = await db.execute(
            select(Prescription).where(Prescription.id == "rx-1")
        )
        if not prescription_result.scalar_one_or_none():
            db.add(Prescription(
                id="rx-1",
                patient_id="p-1",
                uploading_user_id="p-1",
                storage_key="demo_rx_1.jpg",
                original_filename="prescription_anil_kumar.jpg",
                file_size=245000,
                mime_type="image/jpeg",
                prescription_date="12 Aug 2026",
                doctor_name="Dr. Rahul Patel",
                status="verified",
            ))
            await db.flush()
            db.add_all([
                PrescriptionMedicine(
                    id="pm-1",
                    prescription_id="rx-1",
                    medicine_catalog_id="m-1",
                    original_extracted_name="Metformin 500mg",
                    verified_name="Metformin 500 mg",
                    dosage="1 tablet",
                    verified_dosage="1 tablet",
                    frequency="Twice daily",
                    verified_frequency="Twice daily",
                    instructions="Take twice daily after meals",
                    verified_instructions="Take twice daily after meals",
                    confidence=95.0,
                    verification_status="verified",
                ),
                PrescriptionMedicine(
                    id="pm-2",
                    prescription_id="rx-1",
                    medicine_catalog_id="m-2",
                    original_extracted_name="Atorva 10mg",
                    verified_name="Atorvastatin 10 mg",
                    dosage="1 tablet",
                    verified_dosage="1 tablet",
                    frequency="At bedtime",
                    verified_frequency="At bedtime",
                    instructions="Take 1 tablet at bedtime",
                    verified_instructions="Take 1 tablet at bedtime",
                    confidence=92.0,
                    verification_status="verified",
                ),
            ])

        pending_result = await db.execute(
            select(Prescription).where(Prescription.id == "rx-2")
        )
        if not pending_result.scalar_one_or_none():
            db.add(Prescription(
                id="rx-2",
                patient_id="p-1",
                uploading_user_id="p-1",
                storage_key="demo_rx_2.jpg",
                original_filename="prescription_scan_pending.jpg",
                file_size=312000,
                mime_type="image/jpeg",
                prescription_date="14 Oct 2026",
                doctor_name="Dr. Rahul Patel",
                status="needs_review",
            ))
            await db.flush()
            db.add(PrescriptionMedicine(
                id="pm-3",
                prescription_id="rx-2",
                medicine_catalog_id="m-4",
                original_extracted_name="Amlodipine 5mg",
                dosage="1 tablet",
                frequency="Once daily",
                instructions="Morning empty stomach",
                confidence=88.0,
                verification_status="unverified",
            ))

        await db.commit()

    async def register_user(
        self,
        db: AsyncSession,
        name: str,
        email: str,
        password: str,
        role: str = "patient",
        registration_number: Optional[str] = None
    ) -> User:
        # Check existing user
        res = await db.execute(select(User).where(User.email == email))
        if res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A user with this email address already exists."
            )

        user = User(
            email=email,
            full_name=name,
            password_hash=hash_password(password),
            role=role,
            is_active=True,
            is_verified=False
        )
        db.add(user)
        await db.flush()

        if role == "patient":
            patient_profile = PatientProfile(
                user_id=user.id,
                accessibility_preferences={"highContrast": False, "textSize": "normal"}
            )
            db.add(patient_profile)
        elif role == "doctor":
            doctor_profile = DoctorProfile(
                user_id=user.id,
                registration_number=registration_number,
                is_verified=False  # Must be clinically verified!
            )
            db.add(doctor_profile)

        await db.commit()
        await db.refresh(user)
        return user

    async def authenticate_user(self, db: AsyncSession, email: str, password: str) -> User:
        res = await db.execute(select(User).where(User.email == email))
        user = res.scalar_one_or_none()
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password."
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account has been deactivated."
            )
        return user

    async def create_tokens(
        self,
        db: AsyncSession,
        user: User,
        user_agent: Optional[str] = None,
        ip_address: Optional[str] = None
    ) -> Tuple[str, str, int]:
        """
        Creates a short-lived access token and a persisted refresh session.
        Returns: (access_token, refresh_token, expires_in_seconds)
        """
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user.id, "email": user.email, "role": user.role},
            expires_delta=access_token_expires
        )

        refresh_token = generate_refresh_token()
        token_hash = hash_refresh_token(refresh_token)
        refresh_expires = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)

        session = RefreshSession(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=refresh_expires,
            user_agent=user_agent,
            ip_address=ip_address
        )
        db.add(session)
        await db.commit()

        return access_token, refresh_token, int(access_token_expires.total_seconds())

    async def refresh_tokens(self, db: AsyncSession, refresh_token: str) -> Tuple[str, str, int, User]:
        token_hash = hash_refresh_token(refresh_token)
        now = datetime.now(timezone.utc)

        res = await db.execute(
            select(RefreshSession).where(
                and_(
                    RefreshSession.token_hash == token_hash,
                    RefreshSession.revoked_at == None,
                    RefreshSession.expires_at > now
                )
            )
        )
        session = res.scalar_one_or_none()
        if not session:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid, expired, or revoked refresh token."
            )

        # Rotate refresh token
        session.revoked_at = now

        # Fetch user
        user_res = await db.execute(select(User).where(User.id == session.user_id))
        user = user_res.scalar_one_or_none()
        if not user or not user.is_active:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive.")

        access_token, new_refresh_token, expires_in = await self.create_tokens(db, user)
        return access_token, new_refresh_token, expires_in, user

    async def revoke_refresh_token(self, db: AsyncSession, refresh_token: str):
        token_hash = hash_refresh_token(refresh_token)
        res = await db.execute(select(RefreshSession).where(RefreshSession.token_hash == token_hash))
        session = res.scalar_one_or_none()
        if session:
            session.revoked_at = datetime.now(timezone.utc)
            await db.commit()


auth_service = AuthService()
