import json
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sse_starlette.sse import EventSourceResponse

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.query import AnswerEvent, QueryRequest
from backend.app.services.qa_module import QAModule, get_qa_module

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
QA = Annotated[QAModule, Depends(get_qa_module)]


@router.post(
    "/",
    status_code=status.HTTP_200_OK,
)
async def query(
    body: QueryRequest,
    current_user: CurrentUser = None,
    qa_module: QA = None,
) -> EventSourceResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if qa_module is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    async def event_generator():
        try:
            async for answer_event in qa_module.answer_question(
                workspace_id=body.workspace_id,
                question=body.question,
                conversation_id=body.conversation_id,
                user_id=current_user.user_id,
            ):
                yield {
                    "event": answer_event.event,
                    "data": json.dumps(answer_event.model_dump(), default=str),
                }
        except Exception as exc:
            logger.error("SSE stream error: %s", exc)
            error_event = AnswerEvent(event="error", data=str(exc))
            yield {
                "event": "error",
                "data": json.dumps(error_event.model_dump(), default=str),
            }

    return EventSourceResponse(event_generator())
