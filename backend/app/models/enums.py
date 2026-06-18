from enum import Enum


class DocumentStatus(str, Enum):
    UPLOADED = "uploaded"
    INGESTING = "ingesting"
    READY = "ready"
    ERROR = "error"
    DELETED = "deleted"


class FeedbackValue(str, Enum):
    UP = "up"
    DOWN = "down"


class ConnectorType(str, Enum):
    GOOGLE_DRIVE = "google-drive"
    NOTION = "notion"


class SyncStatus(str, Enum):
    IDLE = "idle"
    SYNCING = "syncing"
    ERROR = "error"


class EventType(str, Enum):
    INGESTED = "ingested"
    FAILED = "failed"
    QUERY = "query"


class EventSource(str, Enum):
    GOOGLE_DRIVE = "google-drive"
    NOTION = "notion"
    MANUAL = "manual"
