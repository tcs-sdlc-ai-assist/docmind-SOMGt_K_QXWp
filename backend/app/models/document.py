from datetime import datetime, timezone
from typing import Optional

from beanie import Document
from pydantic import Field

from backend.app.models.enums import DocumentStatus


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DocumentModel(Document):
    workspace_id: str
    name: str
    status: DocumentStatus = DocumentStatus.UPLOADED
    file_url: str = ""
    encryption_key: Optional[str] = None
    pii: list[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=_utcnow)
    updated_at: datetime = Field(default_factory=_utcnow)
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "documents"
        indexes = [
            [("workspace_id", 1), ("status", 1)],
        ]
