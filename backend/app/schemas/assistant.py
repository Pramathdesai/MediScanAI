from typing import List, Optional
from pydantic import BaseModel


class MessageCreate(BaseModel):
    content: str


class MessageResponse(BaseModel):
    id: str
    role: str  # user, assistant
    content: str
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class ConversationResponse(BaseModel):
    id: str
    title: str
    created_at: str
    messages: List[MessageResponse] = []

    class Config:
        from_attributes = True
