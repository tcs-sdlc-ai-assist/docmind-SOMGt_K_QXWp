from typing import Optional

from pydantic import BaseModel, Field


class QueryRequest(BaseModel):
    workspace_id: str
    question: str = Field(..., min_length=1)
    conversation_id: Optional[str] = None


class CitationSchema(BaseModel):
    chunk_id: str
    document_id: str
    document_name: str
    page: int
    passage: str


class AnswerEvent(BaseModel):
    event: str = "token"
    data: str = ""
    citations: list[CitationSchema] = []
    message_id: Optional[str] = None
    conversation_id: Optional[str] = None
