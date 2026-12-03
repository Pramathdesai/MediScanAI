from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel
from backend.app.core.database import get_db
from backend.app.models.common import Notification
from backend.app.models.user import User
from backend.app.api.v1.deps import get_current_user

router = APIRouter()


class NotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    type: str
    isRead: bool
    created_at: str

    class Config:
        from_attributes = True


@router.get("/", response_model=List[NotificationResponse])
async def list_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(Notification)
        .where(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
    )
    items = list(res.scalars().all())
    return [
        NotificationResponse(
            id=n.id,
            title=n.title,
            message=n.message,
            type=n.notification_type,
            isRead=n.is_read,
            created_at=n.created_at.isoformat()
        )
        for n in items
    ]


@router.post("/{notification_id}/read")
async def mark_notification_read(
    notification_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(Notification).where(
            and_(
                Notification.id == notification_id,
                Notification.user_id == current_user.id
            )
        )
    )
    notif = res.scalar_one_or_none()
    if notif:
        notif.is_read = True
        await db.commit()
    return {"status": "success"}


@router.post("/read-all")
async def mark_all_read(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(select(Notification).where(Notification.user_id == current_user.id))
    for n in res.scalars().all():
        n.is_read = True
    await db.commit()
    return {"status": "success"}
