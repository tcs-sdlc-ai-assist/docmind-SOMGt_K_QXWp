import logging
from datetime import datetime, timezone
from typing import Optional

from backend.app.models.enums import EventSource, EventType
from backend.app.models.ingestion_event import IngestionEventModel

logger = logging.getLogger(__name__)


class EventLog:
    """Service for recording and querying ingestion events."""

    async def log_event(
        self,
        workspace_id: str,
        document_id: str,
        event_type: EventType,
        source: EventSource,
        token_count: int = 0,
        query_count: int = 0,
    ) -> IngestionEventModel:
        """Create and persist a new ingestion event with the current timestamp."""
        try:
            event = IngestionEventModel(
                workspace_id=workspace_id,
                document_id=document_id,
                event_type=event_type,
                source=source,
                timestamp=datetime.now(timezone.utc),
                token_count=token_count,
                query_count=query_count,
            )
            await event.insert()
            logger.info(
                "Logged event %s for document %s in workspace %s",
                event_type.value,
                document_id,
                workspace_id,
            )
            return event
        except Exception as exc:
            logger.error(
                "Failed to log event %s for document %s: %s",
                event_type.value,
                document_id,
                exc,
            )
            raise

    async def get_events(
        self,
        workspace_id: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
    ) -> list[IngestionEventModel]:
        """Query events filtered by workspace_id and optional date range."""
        try:
            query = IngestionEventModel.find(
                IngestionEventModel.workspace_id == workspace_id,
            )

            if start_date is not None:
                query = query.find(IngestionEventModel.timestamp >= start_date)

            if end_date is not None:
                query = query.find(IngestionEventModel.timestamp <= end_date)

            events = await query.to_list()
            return events
        except Exception as exc:
            logger.error(
                "Failed to get events for workspace %s: %s",
                workspace_id,
                exc,
            )
            raise


_event_log: Optional[EventLog] = None


def get_event_log() -> EventLog:
    """Factory function returning a singleton EventLog instance."""
    global _event_log
    if _event_log is None:
        _event_log = EventLog()
    return _event_log
