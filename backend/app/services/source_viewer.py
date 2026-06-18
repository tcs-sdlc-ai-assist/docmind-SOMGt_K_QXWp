import logging
from typing import Optional

from beanie import PydanticObjectId

from backend.app.core.exceptions import SourceViewError
from backend.app.models.document import DocumentModel
from backend.app.services.storage_service import S3StorageService, get_storage_service

logger = logging.getLogger(__name__)


class SourceViewer:
    """Service for generating signed URLs to view document sources."""

    def __init__(self, storage_service: S3StorageService) -> None:
        self._storage = storage_service

    async def get_signed_url(
        self,
        document_id: str,
        workspace_id: str,
    ) -> str:
        """Generate a signed URL for viewing a document.

        Args:
            document_id: The document to generate a URL for.
            workspace_id: The workspace for ownership verification.

        Returns:
            A presigned URL string for accessing the document.

        Raises:
            SourceViewError: If the document is not found or workspace mismatch.
        """
        try:
            doc = await DocumentModel.get(PydanticObjectId(document_id))
            if doc is None:
                raise SourceViewError(
                    message=f"Document {document_id} not found"
                )

            if doc.workspace_id != workspace_id:
                raise SourceViewError(
                    message=f"Document {document_id} does not belong to workspace {workspace_id}"
                )

            if not doc.file_url:
                raise SourceViewError(
                    message=f"Document {document_id} has no associated file"
                )

            signed_url = await self._storage.generate_signed_url(doc.file_url)

            logger.info(
                "Generated signed URL for document %s in workspace %s",
                document_id,
                workspace_id,
            )
            return signed_url

        except SourceViewError:
            raise
        except Exception as exc:
            logger.error(
                "Failed to generate signed URL for document %s: %s",
                document_id,
                exc,
            )
            raise SourceViewError(
                message=f"Failed to generate signed URL: {exc}"
            ) from exc


_source_viewer: Optional[SourceViewer] = None


def get_source_viewer() -> SourceViewer:
    """Factory function returning a singleton SourceViewer instance."""
    global _source_viewer
    if _source_viewer is None:
        _source_viewer = SourceViewer(
            storage_service=get_storage_service(),
        )
    return _source_viewer
