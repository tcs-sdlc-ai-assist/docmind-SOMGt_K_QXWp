from datetime import datetime, timezone

from beanie import Document
from pydantic import Field

from backend.app.models.enums import EventSource, EventType


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class IngestionEventModel(Document):
    workspace_id: str
    document_id: str
    event_type: EventType
    source: EventSource
    timestamp: datetime = Field(default_factory=_utcnow)
    token_count: int = 0
    query_count: int = 0

    class Settings:
        name = "ingestion_events"
        indexes = [
            "workspace_id",
        ]
