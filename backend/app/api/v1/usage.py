import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from backend.app.core.auth import TokenData, get_current_user
from backend.app.schemas.usage import UsageResponse
from backend.app.services.usage_aggregator import UsageAggregator, get_usage_aggregator

logger = logging.getLogger(__name__)

router = APIRouter()

CurrentUser = Annotated[TokenData, Depends(get_current_user)]
UsageAgg = Annotated[UsageAggregator, Depends(get_usage_aggregator)]


@router.get(
    "/workspace/{workspace_id}",
    response_model=UsageResponse,
    status_code=status.HTTP_200_OK,
)
async def get_usage(
    workspace_id: str,
    current_user: CurrentUser = None,
    usage_aggregator: UsageAgg = None,
) -> UsageResponse:
    if current_user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    if usage_aggregator is None:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Service unavailable")

    analytics = await usage_aggregator.get_usage(
        workspace_id=workspace_id,
    )
    return UsageResponse(
        workspace_id=analytics.workspace_id,
        period=analytics.period,
        query_count=analytics.query_count,
        token_count=analytics.token_count,
        estimated_cost_usd=analytics.estimated_cost_usd,
    )
