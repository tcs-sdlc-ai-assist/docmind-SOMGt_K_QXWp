import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from backend.app.core.exceptions import (
    AnalyticsNotFoundError,
    ConnectorAuthError,
    ConnectorSyncError,
    DocMindError,
    DocumentUploadError,
    FeedbackError,
    IngestionError,
    LLMError,
    SourceViewError,
    VectorSearchError,
)

logger = logging.getLogger(__name__)


class ErrorResponse(BaseModel):
    error: str
    detail: str


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(DocumentUploadError)
    async def document_upload_error_handler(request: Request, exc: DocumentUploadError) -> JSONResponse:
        return JSONResponse(
            status_code=400,
            content=ErrorResponse(error="document_upload_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(FeedbackError)
    async def feedback_error_handler(request: Request, exc: FeedbackError) -> JSONResponse:
        return JSONResponse(
            status_code=400,
            content=ErrorResponse(error="feedback_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(SourceViewError)
    async def source_view_error_handler(request: Request, exc: SourceViewError) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content=ErrorResponse(error="source_view_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(AnalyticsNotFoundError)
    async def analytics_not_found_error_handler(request: Request, exc: AnalyticsNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content=ErrorResponse(error="analytics_not_found_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(ConnectorAuthError)
    async def connector_auth_error_handler(request: Request, exc: ConnectorAuthError) -> JSONResponse:
        return JSONResponse(
            status_code=403,
            content=ErrorResponse(error="connector_auth_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(IngestionError)
    async def ingestion_error_handler(request: Request, exc: IngestionError) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content=ErrorResponse(error="ingestion_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(VectorSearchError)
    async def vector_search_error_handler(request: Request, exc: VectorSearchError) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content=ErrorResponse(error="vector_search_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(LLMError)
    async def llm_error_handler(request: Request, exc: LLMError) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content=ErrorResponse(error="llm_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(ConnectorSyncError)
    async def connector_sync_error_handler(request: Request, exc: ConnectorSyncError) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content=ErrorResponse(error="connector_sync_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(DocMindError)
    async def docmind_error_handler(request: Request, exc: DocMindError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=ErrorResponse(error="docmind_error", detail=exc.message).model_dump(),
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception: %s", str(exc))
        return JSONResponse(
            status_code=500,
            content=ErrorResponse(error="internal_server_error", detail="An unexpected error occurred").model_dump(),
        )
