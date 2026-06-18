import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.feedback import FeedbackRequest, FeedbackResponse
from backend.app.services.feedback_manager import FeedbackManager, get_feedback_manager

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
FbManager = Annotated[FeedbackManager, Depends(get_feedback_manager)]


@router.post(
    "/{message_id}/feedback",
    response_model=FeedbackResponse,
    status_code=status.HTTP_201_CREATED,
)
async def submit_feedback(
    message_id: str,
    body: FeedbackRequest,
    current_user: CurrentUser = None,
    feedback_manager: FbManager = None,
) -> FeedbackResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if feedback_manager is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    feedback_model = await feedback_manager.submit_feedback(
        message_id=message_id,
        workspace_id=current_user.workspace_id,
        user_id=current_user.user_id,
        feedback=body.feedback,
    )
    return FeedbackResponse(
        message_id=feedback_model.message_id,
        feedback=feedback_model.feedback.value if hasattr(feedback_model.feedback, "value") else str(feedback_model.feedback),
        created_at=feedback_model.created_at,
    )
