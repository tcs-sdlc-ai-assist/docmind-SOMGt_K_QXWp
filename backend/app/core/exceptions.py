class DocMindError(Exception):
    """Base exception for all DocMind errors."""

    def __init__(self, message: str = "An unexpected error occurred", status_code: int = 500) -> None:
        self.message = message
        self.status_code = status_code
        super().__init__(self.message)


class DocumentUploadError(DocMindError):
    """Raised when a document upload fails."""

    def __init__(self, message: str = "Document upload failed") -> None:
        super().__init__(message=message, status_code=400)


class IngestionError(DocMindError):
    """Raised when document ingestion fails."""

    def __init__(self, message: str = "Document ingestion failed") -> None:
        super().__init__(message=message, status_code=500)


class VectorSearchError(DocMindError):
    """Raised when vector search fails."""

    def __init__(self, message: str = "Vector search failed") -> None:
        super().__init__(message=message, status_code=500)


class LLMError(DocMindError):
    """Raised when LLM processing fails."""

    def __init__(self, message: str = "LLM processing failed") -> None:
        super().__init__(message=message, status_code=500)


class FeedbackError(DocMindError):
    """Raised when feedback submission fails."""

    def __init__(self, message: str = "Feedback submission failed") -> None:
        super().__init__(message=message, status_code=400)


class SourceViewError(DocMindError):
    """Raised when source viewing fails."""

    def __init__(self, message: str = "Source viewing failed") -> None:
        super().__init__(message=message, status_code=404)


class ConnectorAuthError(DocMindError):
    """Raised when connector authentication fails."""

    def __init__(self, message: str = "Connector authentication failed") -> None:
        super().__init__(message=message, status_code=403)


class ConnectorSyncError(DocMindError):
    """Raised when connector sync fails."""

    def __init__(self, message: str = "Connector sync failed") -> None:
        super().__init__(message=message, status_code=500)


class AnalyticsNotFoundError(DocMindError):
    """Raised when analytics data is not found."""

    def __init__(self, message: str = "Analytics data not found") -> None:
        super().__init__(message=message, status_code=404)
