from datetime import datetime, timezone

from beanie import Document
from pydantic import Field


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ChunkModel(Document):
    document_id: str
    workspace_id: str
    page: int
    passage: str
    embedding: list[float] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=_utcnow)

    class Settings:
        name = "chunks"
        indexes = [
            [("document_id", 1), ("workspace_id", 1)],
        ]
