import asyncio
import logging
from datetime import datetime, timezone
from typing import Optional

from beanie import PydanticObjectId

from backend.app.core.config import get_settings
from backend.app.core.exceptions import DocumentUploadError, IngestionError, SourceViewError
from backend.app.models.document import DocumentModel
from backend.app.models.enums import DocumentStatus
from backend.app.services.chunker import chunk_document
from backend.app.services.embedding_service import OpenAIEmbeddingService, get_embedding_service
from backend.app.services.storage_service import S3StorageService, get_storage_service
from backend.app.services.vector_db import VectorDBService, get_vector_db_service

logger = logging.getLogger(__name__)


class DocumentManager:
    """Service for managing the full document lifecycle."""

    def __init__(
        self,
        storage_service: S3StorageService,
        embedding_service: OpenAIEmbeddingService,
        vector_db: VectorDBService,
    ) -> None:
        self._storage = storage_service
        self._embedding = embedding_service
        self._vector_db = vector_db
        self._settings = get_settings()

    async def upload_document(
        self,
        workspace_id: str,
        filename: str,
        file_content: bytes,
    ) -> DocumentModel:
        """Upload a document to S3 and create a DocumentModel record.

        Launches background ingestion after the document is saved.
        """
        try:
            doc = DocumentModel(
                workspace_id=workspace_id,
                name=filename,
                status=DocumentStatus.UPLOADED,
            )
            await doc.insert()

            document_id = str(doc.id)

            file_url = await self._storage.upload_file(
                workspace_id=workspace_id,
                document_id=document_id,
                file_content=file_content,
                filename=filename,
            )

            doc.file_url = file_url
            doc.updated_at = datetime.now(timezone.utc)
            await doc.save()

            # Launch background ingestion
            asyncio.create_task(self._ingest_document(document_id))

            logger.info("Uploaded document %s (%s) to workspace %s", document_id, filename, workspace_id)
            return doc

        except DocumentUploadError:
            raise
        except Exception as exc:
            logger.error("Failed to upload document %s: %s", filename, exc)
            raise DocumentUploadError(
                message=f"Failed to upload document '{filename}': {exc}"
            ) from exc

    async def _ingest_document(self, document_id: str) -> None:
        """Ingest a document: extract text, chunk, embed, and store in vector DB.

        Updates document status throughout the process.
        """
        doc: Optional[DocumentModel] = None
        try:
            doc = await DocumentModel.get(PydanticObjectId(document_id))
            if doc is None:
                logger.error("Document %s not found for ingestion", document_id)
                return

            # Update status to INGESTING
            doc.status = DocumentStatus.INGESTING
            doc.updated_at = datetime.now(timezone.utc)
            await doc.save()

            # Extract text (basic: download and decode bytes)
            file_content = await self._storage.download_file(
                workspace_id=doc.workspace_id,
                document_id=document_id,
                filename=doc.name,
            )

            text = file_content.decode("utf-8", errors="replace")

            if not text.strip():
                logger.warning("Document %s has no extractable text", document_id)
                doc.status = DocumentStatus.READY
                doc.updated_at = datetime.now(timezone.utc)
                await doc.save()
                return

            # Chunk the text
            chunks = await chunk_document(
                text=text,
                chunk_size=self._settings.CHUNK_SIZE,
                chunk_overlap=self._settings.CHUNK_OVERLAP,
            )

            if not chunks:
                logger.warning("No chunks produced for document %s", document_id)
                doc.status = DocumentStatus.READY
                doc.updated_at = datetime.now(timezone.utc)
                await doc.save()
                return

            # Generate embeddings for all chunks
            passages = [c["passage"] for c in chunks]
            embeddings = await self._embedding.embed_batch(passages)

            # Store chunks with embeddings in vector DB
            await self._vector_db.store_embeddings(
                workspace_id=doc.workspace_id,
                document_id=document_id,
                chunks=chunks,
                embeddings=embeddings,
            )

            # Update status to READY
            doc.status = DocumentStatus.READY
            doc.updated_at = datetime.now(timezone.utc)
            await doc.save()

            logger.info(
                "Successfully ingested document %s (%d chunks)",
                document_id,
                len(chunks),
            )

        except Exception as exc:
            logger.error("Ingestion failed for document %s: %s", document_id, exc)
            if doc is not None:
                try:
                    doc.status = DocumentStatus.ERROR
                    doc.updated_at = datetime.now(timezone.utc)
                    await doc.save()
                except Exception as save_exc:
                    logger.error(
                        "Failed to update document %s status to ERROR: %s",
                        document_id,
                        save_exc,
                    )

    async def list_documents(self, workspace_id: str) -> list[DocumentModel]:
        """List all non-deleted documents in a workspace."""
        try:
            documents = await DocumentModel.find(
                DocumentModel.workspace_id == workspace_id,
                DocumentModel.status != DocumentStatus.DELETED,
            ).to_list()
            return documents
        except Exception as exc:
            logger.error("Failed to list documents for workspace %s: %s", workspace_id, exc)
            raise IngestionError(
                message=f"Failed to list documents: {exc}"
            ) from exc

    async def delete_document(self, document_id: str, workspace_id: str) -> None:
        """Delete a document: remove from S3, delete chunks, set status to DELETED."""
        try:
            doc = await DocumentModel.get(PydanticObjectId(document_id))
            if doc is None:
                raise SourceViewError(message=f"Document {document_id} not found")

            if doc.workspace_id != workspace_id:
                raise SourceViewError(
                    message=f"Document {document_id} does not belong to workspace {workspace_id}"
                )

            # Delete from S3
            if doc.file_url:
                try:
                    await self._storage.delete_file(doc.file_url)
                except Exception as s3_exc:
                    logger.warning("Failed to delete S3 file for document %s: %s", document_id, s3_exc)

            # Delete chunks from vector DB
            await self._vector_db.delete_by_document(document_id)

            # Set status to DELETED
            doc.status = DocumentStatus.DELETED
            doc.deleted_at = datetime.now(timezone.utc)
            doc.updated_at = datetime.now(timezone.utc)
            await doc.save()

            logger.info("Deleted document %s from workspace %s", document_id, workspace_id)

        except (SourceViewError, IngestionError):
            raise
        except Exception as exc:
            logger.error("Failed to delete document %s: %s", document_id, exc)
            raise IngestionError(
                message=f"Failed to delete document: {exc}"
            ) from exc

    async def reindex_document(self, document_id: str, workspace_id: str) -> None:
        """Reindex a document: delete old chunks and re-ingest."""
        try:
            doc = await DocumentModel.get(PydanticObjectId(document_id))
            if doc is None:
                raise SourceViewError(message=f"Document {document_id} not found")

            if doc.workspace_id != workspace_id:
                raise SourceViewError(
                    message=f"Document {document_id} does not belong to workspace {workspace_id}"
                )

            # Delete old chunks
            await self._vector_db.delete_by_document(document_id)

            # Re-ingest
            await self._ingest_document(document_id)

            logger.info("Reindexed document %s in workspace %s", document_id, workspace_id)

        except (SourceViewError, IngestionError):
            raise
        except Exception as exc:
            logger.error("Failed to reindex document %s: %s", document_id, exc)
            raise IngestionError(
                message=f"Failed to reindex document: {exc}"
            ) from exc


_document_manager: Optional[DocumentManager] = None


def get_document_manager() -> DocumentManager:
    """Factory function returning a singleton DocumentManager instance."""
    global _document_manager
    if _document_manager is None:
        _document_manager = DocumentManager(
            storage_service=get_storage_service(),
            embedding_service=get_embedding_service(),
            vector_db=get_vector_db_service(),
        )
    return _document_manager
