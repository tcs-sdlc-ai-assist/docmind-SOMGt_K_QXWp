import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.document import SourceViewResponse
from backend.app.services.source_viewer import SourceViewer, get_source_viewer

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
SrcViewer = Annotated[SourceViewer, Depends(get_source_viewer)]


@router.get(
    "/{document_id}/source",
    response_model=SourceViewResponse,
    status_code=status.HTTP_200_OK,
)
async def get_document_source(
    document_id: str,
    current_user: CurrentUser = None,
    source_viewer: SrcViewer = None,
) -> SourceViewResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if source_viewer is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    signed_url = await source_viewer.get_signed_url(
        document_id=document_id,
        workspace_id=current_user.workspace_id,
    )
    return SourceViewResponse(signed_url=signed_url)
