import logging
from typing import Optional

from beanie import PydanticObjectId

from backend.app.core.exceptions import DocMindError
from backend.app.models.conversation import ConversationModel, MessageModel

logger = logging.getLogger(__name__)


class ConversationManager:
    """Service for managing conversations and messages."""

    async def start_conversation(
        self,
        workspace_id: str,
        user_id: str,
    ) -> ConversationModel:
        """Create a new conversation in the given workspace.

        Args:
            workspace_id: The workspace this conversation belongs to.
            user_id: The user starting the conversation.

        Returns:
            The newly created ConversationModel.
        """
        try:
            conversation = ConversationModel(
                workspace_id=workspace_id,
                user_id=user_id,
            )
            await conversation.insert()
            logger.info(
                "Started conversation %s for user %s in workspace %s",
                str(conversation.id),
                user_id,
                workspace_id,
            )
            return conversation
        except Exception as exc:
            logger.error("Failed to start conversation: %s", exc)
            raise DocMindError(
                message=f"Failed to start conversation: {exc}",
                status_code=500,
            ) from exc

    async def add_message(
        self,
        conversation_id: str,
        question: str,
        answer: str,
        citations: list[dict],
        workspace_id: str,
    ) -> MessageModel:
        """Append a message (Q&A pair) to an existing conversation.

        Args:
            conversation_id: The conversation to append to.
            question: The user's question.
            answer: The generated answer.
            citations: List of citation dicts.
            workspace_id: The workspace for ownership verification.

        Returns:
            The newly created MessageModel.
        """
        try:
            conversation = await ConversationModel.get(PydanticObjectId(conversation_id))
            if conversation is None:
                raise DocMindError(
                    message=f"Conversation {conversation_id} not found",
                    status_code=404,
                )

            if conversation.workspace_id != workspace_id:
                raise DocMindError(
                    message=f"Conversation {conversation_id} does not belong to workspace {workspace_id}",
                    status_code=403,
                )

            message = MessageModel(
                question=question,
                answer=answer,
                citations=citations,
            )
            conversation.messages.append(message)
            await conversation.save()

            logger.info(
                "Added message %s to conversation %s",
                message.message_id,
                conversation_id,
            )
            return message

        except DocMindError:
            raise
        except Exception as exc:
            logger.error("Failed to add message to conversation %s: %s", conversation_id, exc)
            raise DocMindError(
                message=f"Failed to add message: {exc}",
                status_code=500,
            ) from exc

    async def get_conversation(
        self,
        conversation_id: str,
        workspace_id: str,
    ) -> ConversationModel:
        """Fetch a conversation with workspace ownership check.

        Args:
            conversation_id: The conversation to fetch.
            workspace_id: The workspace for ownership verification.

        Returns:
            The ConversationModel.
        """
        try:
            conversation = await ConversationModel.get(PydanticObjectId(conversation_id))
            if conversation is None:
                raise DocMindError(
                    message=f"Conversation {conversation_id} not found",
                    status_code=404,
                )

            if conversation.workspace_id != workspace_id:
                raise DocMindError(
                    message=f"Conversation {conversation_id} does not belong to workspace {workspace_id}",
                    status_code=403,
                )

            return conversation

        except DocMindError:
            raise
        except Exception as exc:
            logger.error("Failed to get conversation %s: %s", conversation_id, exc)
            raise DocMindError(
                message=f"Failed to get conversation: {exc}",
                status_code=500,
            ) from exc

    async def list_conversations(
        self,
        workspace_id: str,
        user_id: str,
    ) -> list[dict]:
        """List conversations for a user in a workspace.

        Returns a list of dicts with id, first_question, message_count, created_at.
        """
        try:
            conversations = await ConversationModel.find(
                ConversationModel.workspace_id == workspace_id,
                ConversationModel.user_id == user_id,
            ).sort("-created_at").to_list()

            result: list[dict] = []
            for conv in conversations:
                first_question = ""
                if conv.messages:
                    first_question = conv.messages[0].question

                result.append({
                    "id": str(conv.id),
                    "first_question": first_question,
                    "message_count": len(conv.messages),
                    "created_at": conv.created_at,
                })

            return result

        except Exception as exc:
            logger.error(
                "Failed to list conversations for user %s in workspace %s: %s",
                user_id,
                workspace_id,
                exc,
            )
            raise DocMindError(
                message=f"Failed to list conversations: {exc}",
                status_code=500,
            ) from exc

    async def get_context_messages(
        self,
        conversation_id: str,
        limit: int = 5,
    ) -> list[MessageModel]:
        """Get the last N messages from a conversation for context.

        Args:
            conversation_id: The conversation to fetch messages from.
            limit: Maximum number of recent messages to return.

        Returns:
            List of the most recent MessageModel objects.
        """
        try:
            conversation = await ConversationModel.get(PydanticObjectId(conversation_id))
            if conversation is None:
                return []

            messages = conversation.messages
            if len(messages) <= limit:
                return messages

            return messages[-limit:]

        except Exception as exc:
            logger.error("Failed to get context messages for conversation %s: %s", conversation_id, exc)
            return []


_conversation_manager: Optional[ConversationManager] = None


def get_conversation_manager() -> ConversationManager:
    """Factory function returning a singleton ConversationManager instance."""
    global _conversation_manager
    if _conversation_manager is None:
        _conversation_manager = ConversationManager()
    return _conversation_manager
