from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class FeedbackRequest(BaseModel):
    feedback: Literal["up", "down"]


class FeedbackResponse(BaseModel):
    message_id: str
    feedback: str
    created_at: datetime
