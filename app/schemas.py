from datetime import datetime

from pydantic import BaseModel


class ChatResponse(BaseModel):
    session_id: str
    prompt: str
    reply: str
    history_length: int


class ChatMessageRead(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
