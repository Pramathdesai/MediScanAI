import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from sqlalchemy.orm import selectinload
from backend.app.core.database import get_db
from backend.app.schemas.assistant import MessageCreate, MessageResponse, ConversationResponse
from backend.app.models.assistant import ChatConversation, ChatMessage
from backend.app.models.user import User
from backend.app.services.ai_service import ai_service, SafetyPolicy
from backend.app.api.v1.deps import get_current_user

router = APIRouter()


@router.get("/conversations", response_model=List[ConversationResponse])
async def list_conversations(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(ChatConversation)
        .options(selectinload(ChatConversation.messages))
        .where(ChatConversation.user_id == current_user.id)
        .order_by(ChatConversation.updated_at.desc())
    )
    convs = list(res.scalars().all())

    return [
        ConversationResponse(
            id=c.id,
            title=c.title,
            created_at=c.created_at.isoformat(),
            messages=[
                MessageResponse(id=m.id, role=m.role, content=m.content, created_at=m.created_at.isoformat())
                for m in c.messages
            ]
        )
        for c in convs
    ]


@router.post("/conversations", response_model=ConversationResponse)
async def create_conversation(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conv = ChatConversation(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        title="Medicine Discussion"
    )
    db.add(conv)
    # Add initial greeting
    greeting = ChatMessage(
        conversation_id=conv.id,
        role="assistant",
        content="Hello! I'm MediScan Assistant. How can I help you with your medicines or prescriptions today?"
    )
    db.add(greeting)
    await db.commit()
    await db.refresh(conv)

    return ConversationResponse(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at.isoformat(),
        messages=[
            MessageResponse(id=greeting.id, role=greeting.role, content=greeting.content, created_at=greeting.created_at.isoformat())
        ]
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationResponse)
async def get_conversation(
    conversation_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(ChatConversation)
        .options(selectinload(ChatConversation.messages))
        .where(
            and_(
                ChatConversation.id == conversation_id,
                ChatConversation.user_id == current_user.id
            )
        )
    )
    conv = res.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    return ConversationResponse(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at.isoformat(),
        messages=[
            MessageResponse(id=m.id, role=m.role, content=m.content, created_at=m.created_at.isoformat())
            for m in conv.messages
        ]
    )


@router.post("/conversations/{conversation_id}/messages", response_model=MessageResponse)
async def post_message(
    conversation_id: str,
    req: MessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    res = await db.execute(
        select(ChatConversation).where(
            and_(
                ChatConversation.id == conversation_id,
                ChatConversation.user_id == current_user.id
            )
        )
    )
    conv = res.scalar_one_or_none()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    history_res = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.conversation_id == conv.id)
        .order_by(ChatMessage.created_at.desc())
        .limit(10)
    )
    history = list(reversed(history_res.scalars().all()))
    conversation_context = "\n".join(
        f"{message.role}: {message.content[:1000]}" for message in history
    )

    # Record user message
    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="user",
        content=req.content
    )
    db.add(user_msg)

    # Generate AI response through configured provider and safety policy
    ai_reply_text = await ai_service.answer_question(req.content, context=conversation_context or None)

    ai_msg = ChatMessage(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="assistant",
        content=ai_reply_text
    )
    db.add(ai_msg)
    await db.commit()

    return MessageResponse(
        id=ai_msg.id,
        role=ai_msg.role,
        content=ai_msg.content,
        created_at=ai_msg.created_at.isoformat()
    )


@router.post("/chat", response_model=MessageResponse)
async def quick_chat(
    req: MessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user)
):
    """Direct chat endpoint for interactive assistant UI."""
    ai_reply_text = await ai_service.answer_question(req.content)
    return MessageResponse(
        id=f"msg-{uuid.uuid4().hex[:8]}",
        role="assistant",
        content=ai_reply_text
    )
