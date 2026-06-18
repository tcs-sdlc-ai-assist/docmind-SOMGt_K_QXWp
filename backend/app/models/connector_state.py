from datetime import datetime, timezone
from typing import Optional

from beanie import Document
from pydantic import Field

from backend.app.models.enums import ConnectorType, SyncStatus


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ConnectorStateModel(Document):
    workspace_id: str
    connector_type: ConnectorType
    oauth_token: str = ""
    last_sync: Optional[datetime] = None
    sync_status: SyncStatus = SyncStatus.IDLE
    error_message: Optional[str] = None
    created_at: datetime = Field(default_factory=_utcnow)
    updated_at: datetime = Field(default_factory=_utcnow)

    class Settings:
        name = "connector_states"
        indexes = [
            [("workspace_id", 1), ("connector_type", 1)],
        ]
