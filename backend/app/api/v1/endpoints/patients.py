from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from backend.app.core.database import get_db
from backend.app.schemas.user import PatientProfileResponse, PatientProfileUpdate
from backend.app.models.user import User, PatientProfile, UserSettings
from backend.app.api.v1.deps import get_current_patient

router = APIRouter()


@router.get("/me", response_model=PatientProfileResponse)
async def get_patient_profile(
    db: AsyncSession = Depends(get_db),
    patient_user: User = Depends(get_current_patient)
):
    res = await db.execute(select(PatientProfile).where(PatientProfile.user_id == patient_user.id))
    profile = res.scalar_one_or_none()
    settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == patient_user.id))
    user_settings = settings_res.scalar_one_or_none()
    details = user_settings.profile_details if user_settings else {}

    return PatientProfileResponse(
        id=patient_user.id,
        name=patient_user.full_name,
        email=patient_user.email,
        role="patient",
        age=profile.age if profile else None,
        phone=profile.phone if profile else None,
        emergencyContact=profile.emergency_contact if profile else None,
        avatarUrl=patient_user.avatar_url,
        bloodGroup=details.get("bloodGroup"),
        allergies=details.get("allergies"),
        address=details.get("address"),
        chronicConditions=details.get("chronicConditions"),
        accessibility_preferences=profile.accessibility_preferences if profile else None
    )


@router.patch("/me", response_model=PatientProfileResponse)
async def update_patient_profile(
    updates: PatientProfileUpdate,
    db: AsyncSession = Depends(get_db),
    patient_user: User = Depends(get_current_patient)
):
    if updates.name:
        patient_user.full_name = updates.name

    res = await db.execute(select(PatientProfile).where(PatientProfile.user_id == patient_user.id))
    profile = res.scalar_one_or_none()
    settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == patient_user.id))
    user_settings = settings_res.scalar_one_or_none()
    if not profile:
        profile = PatientProfile(user_id=patient_user.id)
        db.add(profile)

    if "age" in updates.model_fields_set:
        profile.age = updates.age
    if "phone" in updates.model_fields_set:
        profile.phone = updates.phone
    if "emergencyContact" in updates.model_fields_set:
        profile.emergency_contact = updates.emergencyContact
    if updates.accessibility_preferences is not None:
        profile.accessibility_preferences = updates.accessibility_preferences

    details = {
        key: value
        for key, value in {
            "bloodGroup": updates.bloodGroup,
            "allergies": updates.allergies,
            "address": updates.address,
            "chronicConditions": updates.chronicConditions,
        }.items()
        if key in updates.model_fields_set
    }
    if details:
        if not user_settings:
            user_settings = UserSettings(user_id=patient_user.id)
            db.add(user_settings)
        user_settings.profile_details = {**(user_settings.profile_details or {}), **details}

    await db.commit()
    await db.refresh(patient_user)
    await db.refresh(profile)

    return PatientProfileResponse(
        id=patient_user.id,
        name=patient_user.full_name,
        email=patient_user.email,
        role="patient",
        age=profile.age,
        phone=profile.phone,
        emergencyContact=profile.emergency_contact,
        avatarUrl=patient_user.avatar_url,
        bloodGroup=(user_settings.profile_details or {}).get("bloodGroup") if user_settings else None,
        allergies=(user_settings.profile_details or {}).get("allergies") if user_settings else None,
        address=(user_settings.profile_details or {}).get("address") if user_settings else None,
        chronicConditions=(user_settings.profile_details or {}).get("chronicConditions") if user_settings else None,
        accessibility_preferences=profile.accessibility_preferences
    )
