import asyncio
import logging
from datetime import datetime, timezone
from typing import Callable, Optional

from backend.app.core.exceptions import ConnectorAuthError, ConnectorSyncError
from backend.app.models.connector_state import ConnectorStateModel
from backend.app.models.enums import ConnectorType, EventSource, EventType, SyncStatus
from backend.app.services.connector_worker import BaseConnectorWorker, get_connector_worker
from backend.app.services.document_manager import DocumentManager, get_document_manager
from backend.app.services.event_log import EventLog, get_event_log

logger = logging.getLogger(__name__)


class ConnectorManager:
    """Service for orchestrating connector sync operations."""

    def __init__(
        self,
        connector_worker_factory: Callable[[ConnectorType], BaseConnectorWorker],
        document_manager: DocumentManager,
        event_log: EventLog,
    ) -> None:
        self._connector_worker_factory = connector_worker_factory
        self._document_manager = document_manager
        self._event_log = event_log

    async def sync_connector(
        self,
        workspace_id: str,
        connector_type: ConnectorType,
        oauth_token: str,
    ) -> ConnectorStateModel:
        """Start a connector sync.

        Finds or creates a ConnectorStateModel, sets status to syncing,
        stores the encrypted oauth_token, and launches a background sync task.
        """
        try:
            connector_state = await ConnectorStateModel.find_one(
                ConnectorStateModel.workspace_id == workspace_id,
                ConnectorStateModel.connector_type == connector_type,
            )

            if connector_state is None:
                connector_state = ConnectorStateModel(
                    workspace_id=workspace_id,
                    connector_type=connector_type,
                    oauth_token=oauth_token,
                    sync_status=SyncStatus.SYNCING,
                    error_message=None,
                    updated_at=datetime.now(timezone.utc),
                )
                await connector_state.insert()
            else:
                connector_state.oauth_token = oauth_token
                connector_state.sync_status = SyncStatus.SYNCING
                connector_state.error_message = None
                connector_state.updated_at = datetime.now(timezone.utc)
                await connector_state.save()

            connector_state_id = str(connector_state.id)

            asyncio.create_task(
                self._do_sync(workspace_id, connector_type, connector_state_id),
            )

            logger.info(
                "Started sync for connector %s in workspace %s",
                connector_type.value,
                workspace_id,
            )
            return connector_state

        except (ConnectorAuthError, ConnectorSyncError):
            raise
        except Exception as exc:
            logger.error(
                "Failed to start sync for connector %s in workspace %s: %s",
                connector_type.value,
                workspace_id,
                exc,
            )
            raise ConnectorSyncError(
                message=f"Failed to start connector sync: {exc}",
            ) from exc

    async def _do_sync(
        self,
        workspace_id: str,
        connector_type: ConnectorType,
        connector_state_id: str,
    ) -> None:
        """Background task that performs the actual connector sync.

        Fetches documents from the external source, uploads each via
        document_manager, logs events, and updates the connector state.
        """
        from beanie import PydanticObjectId

        connector_state: Optional[ConnectorStateModel] = None
        try:
            connector_state = await ConnectorStateModel.get(
                PydanticObjectId(connector_state_id),
            )
            if connector_state is None:
                logger.error("ConnectorState %s not found", connector_state_id)
                return

            worker = self._connector_worker_factory(connector_type)
            documents = await worker.fetch_documents(
                workspace_id=workspace_id,
                oauth_token=connector_state.oauth_token,
            )

            # Map connector type to event source
            source_map: dict[ConnectorType, EventSource] = {
                ConnectorType.GOOGLE_DRIVE: EventSource.GOOGLE_DRIVE,
                ConnectorType.NOTION: EventSource.NOTION,
            }
            event_source = source_map.get(connector_type, EventSource.MANUAL)

            for doc_data in documents:
                try:
                    uploaded_doc = await self._document_manager.upload_document(
                        workspace_id=workspace_id,
                        filename=doc_data["filename"],
                        file_content=doc_data["content"],
                    )

                    await self._event_log.log_event(
                        workspace_id=workspace_id,
                        document_id=str(uploaded_doc.id),
                        event_type=EventType.INGESTED,
                        source=event_source,
                        token_count=len(doc_data["content"]),
                    )
                except Exception as doc_exc:
                    logger.error(
                        "Failed to process document %s during sync: %s",
                        doc_data.get("filename", "unknown"),
                        doc_exc,
                    )
                    await self._event_log.log_event(
                        workspace_id=workspace_id,
                        document_id="",
                        event_type=EventType.FAILED,
                        source=event_source,
                    )

            # Update connector state to idle on success
            connector_state.sync_status = SyncStatus.IDLE
            connector_state.last_sync = datetime.now(timezone.utc)
            connector_state.error_message = None
            connector_state.updated_at = datetime.now(timezone.utc)
            await connector_state.save()

            logger.info(
                "Completed sync for connector %s in workspace %s (%d documents)",
                connector_type.value,
                workspace_id,
                len(documents),
            )

        except Exception as exc:
            logger.error(
                "Sync failed for connector %s in workspace %s: %s",
                connector_type.value,
                workspace_id,
                exc,
            )
            if connector_state is not None:
                try:
                    connector_state.sync_status = SyncStatus.ERROR
                    connector_state.error_message = str(exc)
                    connector_state.updated_at = datetime.now(timezone.utc)
                    await connector_state.save()
                except Exception as save_exc:
                    logger.error(
                        "Failed to update connector state %s to ERROR: %s",
                        connector_state_id,
                        save_exc,
                    )

    async def get_connectors(
        self,
        workspace_id: str,
    ) -> list[ConnectorStateModel]:
        """Query all connector states for a workspace."""
        try:
            connectors = await ConnectorStateModel.find(
                ConnectorStateModel.workspace_id == workspace_id,
            ).to_list()
            return connectors
        except Exception as exc:
            logger.error(
                "Failed to get connectors for workspace %s: %s",
                workspace_id,
                exc,
            )
            raise ConnectorSyncError(
                message=f"Failed to list connectors: {exc}",
            ) from exc


_connector_manager: Optional[ConnectorManager] = None


def get_connector_manager() -> ConnectorManager:
    """Factory function returning a singleton ConnectorManager instance."""
    global _connector_manager
    if _connector_manager is None:
        _connector_manager = ConnectorManager(
            connector_worker_factory=get_connector_worker,
            document_manager=get_document_manager(),
            event_log=get_event_log(),
        )
    return _connector_manager
