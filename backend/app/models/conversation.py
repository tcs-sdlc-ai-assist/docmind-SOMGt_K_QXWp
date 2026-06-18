from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from beanie import Document
from pydantic import BaseModel, Field

from backend.app.models.enums import FeedbackValue


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid4_str() -> str:
    return str(uuid4())


class MessageModel(BaseModel):
    message_id: str = Field(default_factory=_uuid4_str)
    question: str
    answer: str = ""
    citations: list[dict] = Field(default_factory=list)
    feedback: Optional[FeedbackValue] = None
    created_at: datetime = Field(default_factory=_utcnow)


class ConversationModel(Document):
    workspace_id: str
    user_id: str
    messages: list[MessageModel] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=_utcnow)

    class Settings:
        name = "conversations"
        indexes = [
            [("workspace_id", 1), ("user_id", 1)],
        ]
