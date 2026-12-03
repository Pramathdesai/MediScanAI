from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.core.database import get_db
from backend.app.schemas.user import DoctorProfileResponse, DoctorProfileUpdate
from backend.app.models.user import User, DoctorProfile, UserSettings
from backend.app.api.v1.deps import get_current_doctor

router = APIRouter()


@router.get("/me", response_model=DoctorProfileResponse)
async def get_doctor_profile(
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    res = await db.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor_user.id))
    profile = res.scalar_one_or_none()
    settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == doctor_user.id))
    user_settings = settings_res.scalar_one_or_none()
    details = user_settings.profile_details if user_settings else {}

    return DoctorProfileResponse(
        id=doctor_user.id,
        name=doctor_user.full_name,
        email=doctor_user.email,
        role="doctor",
        specialization=profile.specialization if profile else "General Physician",
        registrationNumber=profile.registration_number if profile else None,
        clinic=profile.clinic if profile else None,
        phone=details.get("phone"),
        consultationHours=details.get("consultationHours"),
        avatarUrl=doctor_user.avatar_url,
        is_verified=profile.is_verified if profile else False
    )


@router.patch("/me", response_model=DoctorProfileResponse)
async def update_doctor_profile(
    updates: DoctorProfileUpdate,
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    if updates.name:
        doctor_user.full_name = updates.name

    res = await db.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor_user.id))
    profile = res.scalar_one_or_none()
    settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == doctor_user.id))
    user_settings = settings_res.scalar_one_or_none()
    if not profile:
        profile = DoctorProfile(user_id=doctor_user.id)
        db.add(profile)

    if "specialization" in updates.model_fields_set:
        profile.specialization = updates.specialization
    if "registrationNumber" in updates.model_fields_set:
        profile.registration_number = updates.registrationNumber
    if "clinic" in updates.model_fields_set:
        profile.clinic = updates.clinic

    profile_details_updates = {
        key: value
        for key, value in {
            "phone": updates.phone,
            "consultationHours": updates.consultationHours,
        }.items()
        if key in updates.model_fields_set
    }
    if profile_details_updates:
        if not user_settings:
            user_settings = UserSettings(user_id=doctor_user.id)
            db.add(user_settings)
        user_settings.profile_details = {
            **(user_settings.profile_details or {}),
            **profile_details_updates,
        }

    await db.commit()
    await db.refresh(doctor_user)
    await db.refresh(profile)

    return DoctorProfileResponse(
        id=doctor_user.id,
        name=doctor_user.full_name,
        email=doctor_user.email,
        role="doctor",
        specialization=profile.specialization,
        registrationNumber=profile.registration_number,
        clinic=profile.clinic,
        phone=(user_settings.profile_details or {}).get("phone") if user_settings else None,
        consultationHours=(
            (user_settings.profile_details or {}).get("consultationHours")
            if user_settings
            else None
        ),
        avatarUrl=doctor_user.avatar_url,
        is_verified=profile.is_verified
    )


@router.get("/verification-status")
async def get_doctor_verification_status(
    db: AsyncSession = Depends(get_db),
    doctor_user: User = Depends(get_current_doctor)
):
    res = await db.execute(select(DoctorProfile).where(DoctorProfile.user_id == doctor_user.id))
    profile = res.scalar_one_or_none()
    is_verified = profile.is_verified if profile else False

    return {
        "user_id": doctor_user.id,
        "is_verified": is_verified,
        "registration_number": profile.registration_number if profile else None,
        "message": "Doctor account is verified for clinical reviews." if is_verified else "Doctor account registration is pending clinical credential verification."
    }
