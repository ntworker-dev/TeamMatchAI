from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


class ChatMessage(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    session_id: str = Field(index=True)
    role: str  # "user" или "assistant"
    content: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class TeamSearchSpec(SQLModel, table=True):
    """Последний структурированный запрос на подбор команды от DeepSeek."""

    id: int | None = Field(default=None, primary_key=True)
    session_id: str = Field(index=True, unique=True)
    ready: bool = Field(default=False)
    roles_json: str = Field(default="[]")
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
