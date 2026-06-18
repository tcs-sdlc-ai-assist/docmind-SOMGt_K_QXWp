from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from backend.app.schemas.query import CitationSchema


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    message_id: str
    question: str
    answer: str
    citations: list[CitationSchema] = []
    feedback: Optional[str] = None
    created_at: datetime


class ConversationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    workspace_id: str
    user_id: str
    messages: list[MessageResponse]
    created_at: datetime


class ConversationListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    first_question: str
    message_count: int
    created_at: datetime
