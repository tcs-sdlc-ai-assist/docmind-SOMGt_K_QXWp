from beanie import init_beanie
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from backend.app.core.config import get_settings

_client: AsyncIOMotorClient | None = None
_database: AsyncIOMotorDatabase | None = None


async def init_database() -> None:
    global _client, _database

    settings = get_settings()
    _client = AsyncIOMotorClient(settings.MONGODB_URI)
    _database = _client.get_default_database()

    from backend.app.models.chunk import ChunkModel
    from backend.app.models.connector_state import ConnectorStateModel
    from backend.app.models.conversation import ConversationModel
    from backend.app.models.document import DocumentModel
    from backend.app.models.feedback import FeedbackModel
    from backend.app.models.ingestion_event import IngestionEventModel
    from backend.app.models.usage_analytics import UsageAnalyticsModel

    await init_beanie(
        database=_database,
        document_models=[
            DocumentModel,
            ChunkModel,
            ConversationModel,
            FeedbackModel,
            ConnectorStateModel,
            IngestionEventModel,
            UsageAnalyticsModel,
        ],
    )


async def close_database() -> None:
    global _client, _database
    if _client is not None:
        _client.close()
        _client = None
        _database = None


async def get_database() -> AsyncIOMotorDatabase:
    if _database is None:
        raise RuntimeError("Database is not initialized. Call init_database() first.")
    return _database
