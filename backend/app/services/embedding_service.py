import logging
from abc import ABC, abstractmethod

from openai import AsyncOpenAI
from tenacity import retry, stop_after_attempt, wait_exponential

from backend.app.core.config import Settings, get_settings
from backend.app.core.exceptions import VectorSearchError

logger = logging.getLogger(__name__)


class BaseEmbeddingService(ABC):
    """Abstract base class for embedding services."""

    @abstractmethod
    async def embed_text(self, text: str) -> list[float]:
        """Generate an embedding vector for a single text."""
        ...  # pragma: no cover

    @abstractmethod
    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Generate embedding vectors for a batch of texts."""
        ...  # pragma: no cover


class OpenAIEmbeddingService(BaseEmbeddingService):
    """OpenAI-backed embedding service."""

    def __init__(self, settings: Settings) -> None:
        self._client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        self._model = settings.EMBEDDING_MODEL

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=10),
        reraise=True,
    )
    async def embed_text(self, text: str) -> list[float]:
        """Generate an embedding vector for a single text string."""
        try:
            response = await self._client.embeddings.create(
                model=self._model,
                input=text,
            )
            return response.data[0].embedding
        except Exception as exc:
            logger.error("Failed to embed text: %s", exc)
            raise VectorSearchError(
                message=f"Failed to generate embedding: {exc}"
            ) from exc

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=10),
        reraise=True,
    )
    async def embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Generate embedding vectors for a batch of text strings."""
        if not texts:
            return []
        try:
            response = await self._client.embeddings.create(
                model=self._model,
                input=texts,
            )
            sorted_data = sorted(response.data, key=lambda item: item.index)
            return [item.embedding for item in sorted_data]
        except Exception as exc:
            logger.error("Failed to embed batch of %d texts: %s", len(texts), exc)
            raise VectorSearchError(
                message=f"Failed to generate batch embeddings: {exc}"
            ) from exc


def get_embedding_service() -> OpenAIEmbeddingService:
    """Factory function returning an OpenAIEmbeddingService instance."""
    return OpenAIEmbeddingService(settings=get_settings())
