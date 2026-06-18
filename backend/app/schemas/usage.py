from pydantic import BaseModel


class UsageResponse(BaseModel):
    workspace_id: str
    period: str
    query_count: int
    token_count: int
    estimated_cost_usd: float
