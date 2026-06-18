import logging
from datetime import datetime, timezone
from typing import Optional

from backend.app.core.config import get_settings
from backend.app.core.exceptions import AnalyticsNotFoundError
from backend.app.models.ingestion_event import IngestionEventModel
from backend.app.models.usage_analytics import UsageAnalyticsModel
from backend.app.services.event_log import EventLog, get_event_log

logger = logging.getLogger(__name__)


class UsageAggregator:
    """Service for aggregating usage analytics from ingestion events."""

    def __init__(self, event_log: EventLog) -> None:
        self._event_log = event_log

    async def aggregate_events(
        self,
        workspace_id: str,
        period: str,
    ) -> UsageAnalyticsModel:
        """Aggregate ingestion events for a workspace and period (YYYY-MM).

        Sums token_count and query_count from matching IngestionEventModel
        records, computes estimated_cost_usd, and upserts a
        UsageAnalyticsModel.
        """
        try:
            settings = get_settings()

            # Parse period to determine date range
            year, month = period.split("-")
            start_date = datetime(int(year), int(month), 1, tzinfo=timezone.utc)
            if int(month) == 12:
                end_date = datetime(int(year) + 1, 1, 1, tzinfo=timezone.utc)
            else:
                end_date = datetime(int(year), int(month) + 1, 1, tzinfo=timezone.utc)

            # Query events for the period
            events = await IngestionEventModel.find(
                IngestionEventModel.workspace_id == workspace_id,
                IngestionEventModel.timestamp >= start_date,
                IngestionEventModel.timestamp < end_date,
            ).to_list()

            total_token_count = sum(e.token_count for e in events)
            total_query_count = sum(e.query_count for e in events)
            estimated_cost_usd = (total_token_count / 1000) * settings.COST_PER_1K_TOKENS

            # Upsert: find existing record or create new one
            existing = await UsageAnalyticsModel.find_one(
                UsageAnalyticsModel.workspace_id == workspace_id,
                UsageAnalyticsModel.period == period,
            )

            if existing is not None:
                existing.token_count = total_token_count
                existing.query_count = total_query_count
                existing.estimated_cost_usd = estimated_cost_usd
                existing.last_updated = datetime.now(timezone.utc)
                await existing.save()
                logger.info(
                    "Updated usage analytics for workspace %s period %s",
                    workspace_id,
                    period,
                )
                return existing

            analytics = UsageAnalyticsModel(
                workspace_id=workspace_id,
                period=period,
                token_count=total_token_count,
                query_count=total_query_count,
                estimated_cost_usd=estimated_cost_usd,
                last_updated=datetime.now(timezone.utc),
            )
            await analytics.insert()
            logger.info(
                "Created usage analytics for workspace %s period %s",
                workspace_id,
                period,
            )
            return analytics

        except Exception as exc:
            logger.error(
                "Failed to aggregate events for workspace %s period %s: %s",
                workspace_id,
                period,
                exc,
            )
            raise

    async def get_usage(
        self,
        workspace_id: str,
        period: Optional[str] = None,
    ) -> UsageAnalyticsModel:
        """Retrieve usage analytics for a workspace and period.

        If period is not given, defaults to the current month. If no record
        exists, runs aggregate_events first. Raises AnalyticsNotFoundError
        if still no data after aggregation.
        """
        try:
            if period is None:
                now = datetime.now(timezone.utc)
                period = now.strftime("%Y-%m")

            analytics = await UsageAnalyticsModel.find_one(
                UsageAnalyticsModel.workspace_id == workspace_id,
                UsageAnalyticsModel.period == period,
            )

            if analytics is not None:
                return analytics

            # No record found — run aggregation
            analytics = await self.aggregate_events(workspace_id, period)

            # Re-check after aggregation
            if analytics is not None:
                return analytics

            raise AnalyticsNotFoundError(
                message=f"No analytics data found for workspace {workspace_id} period {period}",
            )

        except AnalyticsNotFoundError:
            raise
        except Exception as exc:
            logger.error(
                "Failed to get usage for workspace %s period %s: %s",
                workspace_id,
                period,
                exc,
            )
            raise


_usage_aggregator: Optional[UsageAggregator] = None


def get_usage_aggregator() -> UsageAggregator:
    """Factory function returning a singleton UsageAggregator instance."""
    global _usage_aggregator
    if _usage_aggregator is None:
        _usage_aggregator = UsageAggregator(event_log=get_event_log())
    return _usage_aggregator
