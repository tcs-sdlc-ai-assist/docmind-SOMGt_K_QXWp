import logging
from collections.abc import AsyncGenerator
from typing import Optional

from backend.app.core.exceptions import LLMError, VectorSearchError
from backend.app.models.chunk import ChunkModel
from backend.app.models.document import DocumentModel
from backend.app.schemas.query import AnswerEvent, CitationSchema
from backend.app.services.conversation_manager import ConversationManager, get_conversation_manager
from backend.app.services.embedding_service import OpenAIEmbeddingService, get_embedding_service
from backend.app.services.llm_provider import OpenAILLMProvider, get_llm_provider
from backend.app.services.vector_db import VectorDBService, get_vector_db_service

from beanie import PydanticObjectId

logger = logging.getLogger(__name__)

_CONTEXT_MESSAGE_LIMIT = 5


def _build_context_text(chunks: list[ChunkModel]) -> str:
    """Build a context string from retrieved chunks."""
    parts: list[str] = []
    for i, chunk in enumerate(chunks, start=1):
        parts.append(f"[{i}] (Document: {chunk.document_id}, Page: {chunk.page})\n{chunk.passage}")
    return "\n\n".join(parts)


def _build_conversation_history(messages: list) -> str:
    """Build a conversation history string from recent messages."""
    if not messages:
        return ""
    parts: list[str] = []
    for msg in messages:
        parts.append(f"User: {msg.question}")
        if msg.answer:
            parts.append(f"Assistant: {msg.answer}")
    return "\n".join(parts)


async def _build_citations(chunks: list[ChunkModel]) -> list[CitationSchema]:
    """Build citation schemas from retrieved chunks, resolving document names."""
    citations: list[CitationSchema] = []
    doc_name_cache: dict[str, str] = {}

    for chunk in chunks:
        doc_name = doc_name_cache.get(chunk.document_id)
        if doc_name is None:
            try:
                doc = await DocumentModel.get(PydanticObjectId(chunk.document_id))
                doc_name = doc.name if doc else "Unknown Document"
            except Exception:
                doc_name = "Unknown Document"
            doc_name_cache[chunk.document_id] = doc_name

        citations.append(
            CitationSchema(
                chunk_id=str(chunk.id) if chunk.id else "",
                document_id=chunk.document_id,
                document_name=doc_name,
                page=chunk.page,
                passage=chunk.passage,
            )
        )
    return citations


class QAModule:
    """Q&A orchestration service that ties together embedding, vector search,
    conversation context, and LLM streaming to answer user questions."""

    def __init__(
        self,
        llm_provider: OpenAILLMProvider,
        embedding_service: OpenAIEmbeddingService,
        vector_db: VectorDBService,
        conversation_manager: ConversationManager,
    ) -> None:
        self._llm = llm_provider
        self._embedding = embedding_service
        self._vector_db = vector_db
        self._conversation = conversation_manager

    async def answer_question(
        self,
        workspace_id: str,
        question: str,
        conversation_id: Optional[str] = None,
        user_id: str = "",
    ) -> AsyncGenerator[AnswerEvent, None]:
        """Answer a question by embedding it, searching for relevant chunks,
        and streaming the LLM response.

        Yields AnswerEvent objects:
        - event="token" with data=<token> for each streamed token
        - event="citations" with citations list
        - event="done" with message_id and conversation_id
        """
        try:
            # Embed the question
            query_embedding = await self._embedding.embed_text(question)

            # Vector search for relevant chunks
            chunks = await self._vector_db.search(
                workspace_id=workspace_id,
                query_embedding=query_embedding,
                top_k=5,
            )

            # If no chunks found, yield "I don't know" response
            if not chunks:
                # Create or get conversation
                if conversation_id is None:
                    conv = await self._conversation.start_conversation(
                        workspace_id=workspace_id,
                        user_id=user_id,
                    )
                    conversation_id = str(conv.id)

                no_answer = "I don't have enough information in the uploaded documents to answer that question."

                yield AnswerEvent(
                    event="token",
                    data=no_answer,
                )

                # Save to conversation
                message = await self._conversation.add_message(
                    conversation_id=conversation_id,
                    question=question,
                    answer=no_answer,
                    citations=[],
                    workspace_id=workspace_id,
                )

                yield AnswerEvent(
                    event="citations",
                    citations=[],
                )

                yield AnswerEvent(
                    event="done",
                    message_id=message.message_id,
                    conversation_id=conversation_id,
                )
                return

            # Build context from retrieved chunks
            context_text = _build_context_text(chunks)

            # Build conversation history if continuing a conversation
            prompt_parts: list[str] = []

            if conversation_id is not None:
                history_messages = await self._conversation.get_context_messages(
                    conversation_id=conversation_id,
                    limit=_CONTEXT_MESSAGE_LIMIT,
                )
                history_text = _build_conversation_history(history_messages)
                if history_text:
                    prompt_parts.append(f"Conversation history:\n{history_text}")
            else:
                # Start a new conversation
                conv = await self._conversation.start_conversation(
                    workspace_id=workspace_id,
                    user_id=user_id,
                )
                conversation_id = str(conv.id)

            prompt = "\n\n".join(prompt_parts) if prompt_parts else ""

            # Stream LLM answer
            full_answer_parts: list[str] = []

            try:
                async for token in self._llm.generate_answer(
                    prompt=prompt,
                    context=context_text,
                    question=question,
                ):
                    full_answer_parts.append(token)
                    yield AnswerEvent(
                        event="token",
                        data=token,
                    )
            except LLMError:
                raise
            except Exception as exc:
                logger.error("LLM streaming failed: %s", exc)
                raise LLMError(message=f"LLM streaming failed: {exc}") from exc

            full_answer = "".join(full_answer_parts)

            # Build citations
            citations = await _build_citations(chunks)

            # Save message to conversation
            citation_dicts = [c.model_dump() for c in citations]
            message = await self._conversation.add_message(
                conversation_id=conversation_id,
                question=question,
                answer=full_answer,
                citations=citation_dicts,
                workspace_id=workspace_id,
            )

            # Yield citations event
            yield AnswerEvent(
                event="citations",
                citations=citations,
            )

            # Yield done event
            yield AnswerEvent(
                event="done",
                message_id=message.message_id,
                conversation_id=conversation_id,
            )

        except (LLMError, VectorSearchError):
            raise
        except Exception as exc:
            logger.error("Failed to answer question in workspace %s: %s", workspace_id, exc)
            raise LLMError(
                message=f"Failed to answer question: {exc}"
            ) from exc


_qa_module: Optional[QAModule] = None


def get_qa_module() -> QAModule:
    """Factory function returning a singleton QAModule instance."""
    global _qa_module
    if _qa_module is None:
        _qa_module = QAModule(
            llm_provider=get_llm_provider(),
            embedding_service=get_embedding_service(),
            vector_db=get_vector_db_service(),
            conversation_manager=get_conversation_manager(),
        )
    return _qa_module
