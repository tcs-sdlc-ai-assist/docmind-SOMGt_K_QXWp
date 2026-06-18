from datetime import datetime, timezone

from beanie import Document
from pydantic import Field
from pymongo import IndexModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UsageAnalyticsModel(Document):
    workspace_id: str
    period: str
    query_count: int = 0
    token_count: int = 0
    estimated_cost_usd: float = 0.0
    last_updated: datetime = Field(default_factory=_utcnow)

    class Settings:
        name = "usage_analytics"
        indexes = [
            IndexModel(
                [("workspace_id", 1), ("period", 1)],
                unique=True,
            ),
        ]
