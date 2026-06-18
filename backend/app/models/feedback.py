from datetime import datetime, timezone

from beanie import Document
from pydantic import Field

from backend.app.models.enums import FeedbackValue


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class FeedbackModel(Document):
    message_id: str
    workspace_id: str
    user_id: str
    feedback: FeedbackValue
    created_at: datetime = Field(default_factory=_utcnow)

    class Settings:
        name = "feedback"
        indexes = [
            [("message_id", 1), ("workspace_id", 1)],
        ]
