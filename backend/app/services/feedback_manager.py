import logging
from typing import Optional

from beanie import PydanticObjectId

from backend.app.core.exceptions import DocMindError, FeedbackError
from backend.app.models.conversation import ConversationModel
from backend.app.models.enums import FeedbackValue
from backend.app.models.feedback import FeedbackModel

logger = logging.getLogger(__name__)


class FeedbackManager:
    """Service for managing user feedback on messages."""

    async def submit_feedback(
        self,
        message_id: str,
        workspace_id: str,
        user_id: str,
        feedback: str,
    ) -> FeedbackModel:
        """Submit feedback for a message and update the message's feedback field.

        Args:
            message_id: The message to provide feedback on.
            workspace_id: The workspace for scoping.
            user_id: The user submitting feedback.
            feedback: The feedback value ("up" or "down").

        Returns:
            The created FeedbackModel.
        """
        try:
            feedback_value = FeedbackValue(feedback)
        except ValueError:
            raise FeedbackError(
                message=f"Invalid feedback value: '{feedback}'. Must be 'up' or 'down'."
            )

        try:
            # Create the feedback record
            feedback_model = FeedbackModel(
                message_id=message_id,
                workspace_id=workspace_id,
                user_id=user_id,
                feedback=feedback_value,
            )
            await feedback_model.insert()

            # Update the feedback field on the corresponding MessageModel in the conversation
            await self._update_message_feedback(
                message_id=message_id,
                workspace_id=workspace_id,
                feedback_value=feedback_value,
            )

            logger.info(
                "Submitted feedback '%s' for message %s by user %s",
                feedback,
                message_id,
                user_id,
            )
            return feedback_model

        except FeedbackError:
            raise
        except Exception as exc:
            logger.error("Failed to submit feedback for message %s: %s", message_id, exc)
            raise FeedbackError(
                message=f"Failed to submit feedback: {exc}"
            ) from exc

    async def _update_message_feedback(
        self,
        message_id: str,
        workspace_id: str,
        feedback_value: FeedbackValue,
    ) -> None:
        """Find the conversation containing the message and update its feedback field."""
        try:
            # Search for the conversation containing this message
            conversations = await ConversationModel.find(
                ConversationModel.workspace_id == workspace_id,
            ).to_list()

            for conversation in conversations:
                for message in conversation.messages:
                    if message.message_id == message_id:
                        message.feedback = feedback_value
                        await conversation.save()
                        logger.info(
                            "Updated feedback on message %s in conversation %s",
                            message_id,
                            str(conversation.id),
                        )
                        return

            logger.warning(
                "Message %s not found in any conversation in workspace %s",
                message_id,
                workspace_id,
            )

        except Exception as exc:
            logger.error(
                "Failed to update message feedback for message %s: %s",
                message_id,
                exc,
            )


_feedback_manager: Optional[FeedbackManager] = None


def get_feedback_manager() -> FeedbackManager:
    """Factory function returning a singleton FeedbackManager instance."""
    global _feedback_manager
    if _feedback_manager is None:
        _feedback_manager = FeedbackManager()
    return _feedback_manager
