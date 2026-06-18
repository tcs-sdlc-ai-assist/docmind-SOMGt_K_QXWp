from fastapi import APIRouter

from backend.app.api.v1.health import router as health_router
from backend.app.api.v1.documents import router as documents_router
from backend.app.api.v1.query import router as query_router
from backend.app.api.v1.conversations import router as conversations_router
from backend.app.api.v1.feedback import router as feedback_router
from backend.app.api.v1.source import router as source_router
from backend.app.api.v1.connectors import router as connectors_router
from backend.app.api.v1.usage import router as usage_router

api_router = APIRouter()

api_router.include_router(health_router, prefix="", tags=["health"])
api_router.include_router(documents_router, prefix="/documents", tags=["documents"])
api_router.include_router(query_router, prefix="/query", tags=["query"])
api_router.include_router(conversations_router, prefix="/conversations", tags=["conversations"])
api_router.include_router(feedback_router, prefix="/messages", tags=["feedback"])
api_router.include_router(source_router, prefix="/documents", tags=["source"])
api_router.include_router(connectors_router, prefix="/connectors", tags=["connectors"])
api_router.include_router(usage_router, prefix="/usage", tags=["usage"])
