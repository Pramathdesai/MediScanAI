from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.user import User, PatientProfile, UserSettings
from backend.app.api.v1.deps import get_current_user

router = APIRouter()

DEFAULT_PREFERENCES = {
    "notifications_enabled": True,
    "medication_reminders": True,
    "prescription_updates": True,
    "security_alerts": True,
    "share_health_data": False,
    "personalized_insights": True,
}


class SettingsUpdate(BaseModel):
    accessibility_preferences: Optional[Dict[str, Any]] = None
    notifications_enabled: Optional[bool] = None
    medication_reminders: Optional[bool] = None
    prescription_updates: Optional[bool] = None
    security_alerts: Optional[bool] = None
    share_health_data: Optional[bool] = None
    personalized_insights: Optional[bool] = None


@router.get("/")
async def get_user_settings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    accessibility = {"highContrast": False, "textSize": "normal"}
    if current_user.role == "patient":
        res = await db.execute(select(PatientProfile).where(PatientProfile.user_id == current_user.id))
        prof = res.scalar_one_or_none()
        if prof and prof.accessibility_preferences:
            accessibility = prof.accessibility_preferences
    settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == current_user.id))
    user_settings = settings_res.scalar_one_or_none()
    preferences = {**DEFAULT_PREFERENCES, **(user_settings.preferences if user_settings else {})}
    return {
        "user_id": current_user.id,
        "accessibility_preferences": accessibility,
        **preferences,
    }


@router.patch("/")
async def update_user_settings(
    req: SettingsUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    updates = req.model_dump(exclude_unset=True)
    accessibility = updates.pop("accessibility_preferences", None)
    if accessibility is not None and current_user.role == "patient":
        res = await db.execute(select(PatientProfile).where(PatientProfile.user_id == current_user.id))
        prof = res.scalar_one_or_none()
        if not prof:
            prof = PatientProfile(user_id=current_user.id)
            db.add(prof)
        prof.accessibility_preferences = accessibility

    if updates:
        settings_res = await db.execute(select(UserSettings).where(UserSettings.user_id == current_user.id))
        user_settings = settings_res.scalar_one_or_none()
        if not user_settings:
            user_settings = UserSettings(user_id=current_user.id)
            db.add(user_settings)
        user_settings.preferences = {
            **DEFAULT_PREFERENCES,
            **(user_settings.preferences or {}),
            **updates,
        }

    await db.commit()
    return await get_user_settings(db=db, current_user=current_user)
