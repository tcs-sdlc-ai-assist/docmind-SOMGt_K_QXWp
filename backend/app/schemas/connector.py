from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class ConnectorSyncRequest(BaseModel):
    workspace_id: str
    oauth_token: str


class ConnectorSyncResponse(BaseModel):
    status: str
    workspace_id: str
    connector_type: str


class ConnectorStateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    workspace_id: str
    connector_type: str
    sync_status: str
    last_sync: Optional[datetime] = None
    error_message: Optional[str] = None
    created_at: datetime
