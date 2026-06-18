import logging
from typing import Annotated

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.document import (
    DocumentDeleteResponse,
    DocumentListItem,
    DocumentReindexResponse,
    DocumentUploadResponse,
)
from backend.app.services.document_manager import DocumentManager, get_document_manager

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
DocManager = Annotated[DocumentManager, Depends(get_document_manager)]


@router.post(
    "/",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    file: UploadFile,
    workspace_id: str = Form(...),
    current_user: CurrentUser = None,
    document_manager: DocManager = None,
) -> DocumentUploadResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if document_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    file_content = await file.read()
    doc = await document_manager.upload_document(
        workspace_id=workspace_id,
        filename=file.filename or "untitled",
        file_content=file_content,
    )
    return DocumentUploadResponse(
        document_id=str(doc.id),
        status=doc.status.value,
        name=doc.name,
        created_at=doc.created_at,
    )


@router.get(
    "/",
    response_model=list[DocumentListItem],
    status_code=status.HTTP_200_OK,
)
async def list_documents(
    workspace_id: str,
    current_user: CurrentUser = None,
    document_manager: DocManager = None,
) -> list[DocumentListItem]:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if document_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    documents = await document_manager.list_documents(workspace_id=workspace_id)
    return [DocumentListItem.model_validate(doc, from_attributes=True) for doc in documents]


@router.delete(
    "/{document_id}",
    response_model=DocumentDeleteResponse,
    status_code=status.HTTP_200_OK,
)
async def delete_document(
    document_id: str,
    current_user: CurrentUser = None,
    document_manager: DocManager = None,
) -> DocumentDeleteResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if document_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    await document_manager.delete_document(
        document_id=document_id,
        workspace_id=current_user.workspace_id,
    )
    return DocumentDeleteResponse(document_id=document_id)


@router.post(
    "/{document_id}/reindex",
    response_model=DocumentReindexResponse,
    status_code=status.HTTP_200_OK,
)
async def reindex_document(
    document_id: str,
    current_user: CurrentUser = None,
    document_manager: DocManager = None,
) -> DocumentReindexResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if document_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    await document_manager.reindex_document(
        document_id=document_id,
        workspace_id=current_user.workspace_id,
    )
    return DocumentReindexResponse(document_id=document_id)
