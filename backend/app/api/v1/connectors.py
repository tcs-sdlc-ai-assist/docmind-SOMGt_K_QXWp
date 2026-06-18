import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.models.enums import ConnectorType
from backend.app.schemas.connector import (
    ConnectorStateResponse,
    ConnectorSyncRequest,
    ConnectorSyncResponse,
)
from backend.app.services.connector_manager import ConnectorManager, get_connector_manager

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
ConnManager = Annotated[ConnectorManager, Depends(get_connector_manager)]


@router.post(
    "/google-drive/sync",
    response_model=ConnectorSyncResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def sync_google_drive(
    body: ConnectorSyncRequest,
    current_user: CurrentUser = None,
    connector_manager: ConnManager = None,
) -> ConnectorSyncResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if connector_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    connector_state = await connector_manager.sync_connector(
        workspace_id=body.workspace_id,
        connector_type=ConnectorType.GOOGLE_DRIVE,
        oauth_token=body.oauth_token,
    )
    return ConnectorSyncResponse(
        status=connector_state.sync_status.value if hasattr(connector_state.sync_status, "value") else str(connector_state.sync_status),
        workspace_id=connector_state.workspace_id,
        connector_type=connector_state.connector_type.value if hasattr(connector_state.connector_type, "value") else str(connector_state.connector_type),
    )


@router.post(
    "/notion/sync",
    response_model=ConnectorSyncResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def sync_notion(
    body: ConnectorSyncRequest,
    current_user: CurrentUser = None,
    connector_manager: ConnManager = None,
) -> ConnectorSyncResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if connector_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    connector_state = await connector_manager.sync_connector(
        workspace_id=body.workspace_id,
        connector_type=ConnectorType.NOTION,
        oauth_token=body.oauth_token,
    )
    return ConnectorSyncResponse(
        status=connector_state.sync_status.value if hasattr(connector_state.sync_status, "value") else str(connector_state.sync_status),
        workspace_id=connector_state.workspace_id,
        connector_type=connector_state.connector_type.value if hasattr(connector_state.connector_type, "value") else str(connector_state.connector_type),
    )


@router.get(
    "/",
    response_model=list[ConnectorStateResponse],
    status_code=status.HTTP_200_OK,
)
async def list_connectors(
    workspace_id: str,
    current_user: CurrentUser = None,
    connector_manager: ConnManager = None,
) -> list[ConnectorStateResponse]:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if connector_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    connectors = await connector_manager.get_connectors(workspace_id=workspace_id)
    return [ConnectorStateResponse.model_validate(c, from_attributes=True) for c in connectors]
