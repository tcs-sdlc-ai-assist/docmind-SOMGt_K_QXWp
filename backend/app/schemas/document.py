from datetime import datetime

from pydantic import BaseModel, ConfigDict

from backend.app.models.enums import DocumentStatus


class DocumentUploadResponse(BaseModel):
    document_id: str
    status: str
    name: str
    created_at: datetime


class DocumentListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    workspace_id: str
    name: str
    status: DocumentStatus
    file_url: str
    created_at: datetime
    updated_at: datetime


class DocumentDeleteResponse(BaseModel):
    document_id: str
    status: str = "deleted"


class DocumentReindexResponse(BaseModel):
    document_id: str
    status: str = "reindexing"


class SourceViewResponse(BaseModel):
    signed_url: str
    expires_in: int = 600
