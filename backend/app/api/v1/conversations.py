import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.conversation import ConversationListItem, ConversationResponse
from backend.app.services.conversation_manager import ConversationManager, get_conversation_manager

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
ConvManager = Annotated[ConversationManager, Depends(get_conversation_manager)]


@router.get(
    "/",
    response_model=list[ConversationListItem],
    status_code=status.HTTP_200_OK,
)
async def list_conversations(
    workspace_id: str,
    current_user: CurrentUser = None,
    conversation_manager: ConvManager = None,
) -> list[ConversationListItem]:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if conversation_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    conversations = await conversation_manager.list_conversations(
        workspace_id=workspace_id,
        user_id=current_user.user_id,
    )
    return [ConversationListItem(**conv) for conv in conversations]


@router.get(
    "/{conversation_id}",
    response_model=ConversationResponse,
    status_code=status.HTTP_200_OK,
)
async def get_conversation(
    conversation_id: str,
    current_user: CurrentUser = None,
    conversation_manager: ConvManager = None,
) -> ConversationResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if conversation_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    conversation = await conversation_manager.get_conversation(
        conversation_id=conversation_id,
        workspace_id=current_user.workspace_id,
    )
    return ConversationResponse.model_validate(conversation, from_attributes=True)
