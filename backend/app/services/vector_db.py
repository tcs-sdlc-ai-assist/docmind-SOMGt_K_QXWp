import logging
from typing import Optional

from beanie import PydanticObjectId

from backend.app.core.database import get_database
from backend.app.core.exceptions import VectorSearchError
from backend.app.models.chunk import ChunkModel

logger = logging.getLogger(__name__)

_VECTOR_INDEX_NAME = "vector_index"
_EMBEDDING_FIELD = "embedding"
_NUM_CANDIDATES_MULTIPLIER = 10


class VectorDBService:
    """Service for MongoDB Atlas Vector Search operations on chunk embeddings."""

    async def store_embeddings(
        self,
        workspace_id: str,
        document_id: str,
        chunks: list[dict],
        embeddings: list[list[float]],
    ) -> None:
        """Create ChunkModel documents with embeddings and bulk insert them.

        Args:
            workspace_id: The workspace that owns the document.
            document_id: The document these chunks belong to.
            chunks: List of chunk dicts with keys: page, passage, start_idx, end_idx.
            embeddings: Corresponding embedding vectors for each chunk.
        """
        if len(chunks) != len(embeddings):
            raise VectorSearchError(
                message=f"Chunk count ({len(chunks)}) does not match embedding count ({len(embeddings)})"
            )

        if not chunks:
            logger.warning("No chunks to store for document %s", document_id)
            return

        chunk_models: list[ChunkModel] = []
        for chunk, embedding in zip(chunks, embeddings):
            chunk_model = ChunkModel(
                document_id=document_id,
                workspace_id=workspace_id,
                page=chunk.get("page", 1),
                passage=chunk.get("passage", ""),
                embedding=embedding,
            )
            chunk_models.append(chunk_model)

        try:
            await ChunkModel.insert_many(chunk_models)
            logger.info(
                "Stored %d chunks with embeddings for document %s in workspace %s",
                len(chunk_models),
                document_id,
                workspace_id,
            )
        except Exception as exc:
            logger.error("Failed to store embeddings for document %s: %s", document_id, exc)
            raise VectorSearchError(
                message=f"Failed to store embeddings: {exc}"
            ) from exc

    async def search(
        self,
        workspace_id: str,
        query_embedding: list[float],
        top_k: int = 5,
    ) -> list[ChunkModel]:
        """Search for similar chunks using MongoDB Atlas $vectorSearch.

        Args:
            workspace_id: Scope the search to this workspace.
            query_embedding: The query embedding vector.
            top_k: Number of top results to return.

        Returns:
            List of ChunkModel documents sorted by relevance.
        """
        try:
            db = await get_database()
            collection = db[ChunkModel.Settings.name]

            pipeline = [
                {
                    "$vectorSearch": {
                        "index": _VECTOR_INDEX_NAME,
                        "path": _EMBEDDING_FIELD,
                        "queryVector": query_embedding,
                        "numCandidates": top_k * _NUM_CANDIDATES_MULTIPLIER,
                        "limit": top_k,
                        "filter": {"workspace_id": workspace_id},
                    }
                },
                {
                    "$addFields": {
                        "score": {"$meta": "vectorSearchScore"},
                    }
                },
            ]

            results: list[ChunkModel] = []
            cursor = collection.aggregate(pipeline)
            async for doc in cursor:
                try:
                    chunk = ChunkModel.model_validate(doc)
                    results.append(chunk)
                except Exception:
                    logger.warning("Failed to validate chunk document: %s", doc.get("_id"))
                    continue

            logger.info(
                "Vector search returned %d results for workspace %s",
                len(results),
                workspace_id,
            )
            return results

        except VectorSearchError:
            raise
        except Exception as exc:
            logger.error("Vector search failed for workspace %s: %s", workspace_id, exc)
            raise VectorSearchError(
                message=f"Vector search failed: {exc}"
            ) from exc

    async def delete_by_document(self, document_id: str) -> None:
        """Delete all chunks associated with a document.

        Args:
            document_id: The document whose chunks should be deleted.
        """
        try:
            result = await ChunkModel.find(
                ChunkModel.document_id == document_id
            ).delete()
            deleted_count = result.deleted_count if result else 0
            logger.info(
                "Deleted %d chunks for document %s",
                deleted_count,
                document_id,
            )
        except Exception as exc:
            logger.error("Failed to delete chunks for document %s: %s", document_id, exc)
            raise VectorSearchError(
                message=f"Failed to delete chunks for document {document_id}: {exc}"
            ) from exc


_vector_db_service: Optional[VectorDBService] = None


def get_vector_db_service() -> VectorDBService:
    """Factory function returning a singleton VectorDBService instance."""
    global _vector_db_service
    if _vector_db_service is None:
        _vector_db_service = VectorDBService()
    return _vector_db_service
