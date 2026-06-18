import logging
from abc import ABC, abstractmethod

import httpx

from backend.app.core.exceptions import ConnectorSyncError
from backend.app.models.enums import ConnectorType

logger = logging.getLogger(__name__)

GOOGLE_DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files"
NOTION_SEARCH_URL = "https://api.notion.com/v1/search"
NOTION_API_VERSION = "2022-06-28"


class BaseConnectorWorker(ABC):
    """Abstract base class for connector workers."""

    @abstractmethod
    async def fetch_documents(
        self,
        workspace_id: str,
        oauth_token: str,
    ) -> list[dict]:
        """Fetch documents from the external source.

        Returns a list of dicts with keys:
            - filename (str)
            - content (bytes)
            - source (str)
        """


class GoogleDriveWorker(BaseConnectorWorker):
    """Connector worker for Google Drive."""

    async def fetch_documents(
        self,
        workspace_id: str,
        oauth_token: str,
    ) -> list[dict]:
        """Fetch documents from Google Drive using the Drive v3 API.

        Handles pagination via nextPageToken.
        """
        documents: list[dict] = []
        headers = {"Authorization": f"Bearer {oauth_token}"}
        page_token: str | None = None

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                while True:
                    params: dict[str, str] = {
                        "fields": "nextPageToken,files(id,name,mimeType)",
                        "pageSize": "100",
                    }
                    if page_token is not None:
                        params["pageToken"] = page_token

                    response = await client.get(
                        GOOGLE_DRIVE_FILES_URL,
                        headers=headers,
                        params=params,
                    )

                    if response.status_code != 200:
                        raise ConnectorSyncError(
                            message=f"Google Drive API error: {response.status_code} {response.text}",
                        )

                    data = response.json()
                    files = data.get("files", [])

                    for file_info in files:
                        file_id = file_info["id"]
                        filename = file_info.get("name", file_id)

                        # Download file content
                        download_url = f"{GOOGLE_DRIVE_FILES_URL}/{file_id}"
                        download_params = {"alt": "media"}
                        download_response = await client.get(
                            download_url,
                            headers=headers,
                            params=download_params,
                        )

                        if download_response.status_code != 200:
                            logger.warning(
                                "Failed to download file %s (%s): %s",
                                file_id,
                                filename,
                                download_response.status_code,
                            )
                            continue

                        documents.append({
                            "filename": filename,
                            "content": download_response.content,
                            "source": "google-drive",
                        })

                    page_token = data.get("nextPageToken")
                    if page_token is None:
                        break

            logger.info(
                "Fetched %d documents from Google Drive for workspace %s",
                len(documents),
                workspace_id,
            )
            return documents

        except ConnectorSyncError:
            raise
        except Exception as exc:
            logger.error(
                "Google Drive sync failed for workspace %s: %s",
                workspace_id,
                exc,
            )
            raise ConnectorSyncError(
                message=f"Google Drive sync failed: {exc}",
            ) from exc


class NotionWorker(BaseConnectorWorker):
    """Connector worker for Notion."""

    async def fetch_documents(
        self,
        workspace_id: str,
        oauth_token: str,
    ) -> list[dict]:
        """Fetch pages from Notion using the Notion API.

        Searches for pages and retrieves their content.
        """
        documents: list[dict] = []
        headers = {
            "Authorization": f"Bearer {oauth_token}",
            "Notion-Version": NOTION_API_VERSION,
            "Content-Type": "application/json",
        }
        start_cursor: str | None = None

        try:
            async with httpx.AsyncClient(timeout=60.0) as client:
                while True:
                    body: dict = {
                        "filter": {"property": "object", "value": "page"},
                    }
                    if start_cursor is not None:
                        body["start_cursor"] = start_cursor

                    response = await client.post(
                        NOTION_SEARCH_URL,
                        headers=headers,
                        json=body,
                    )

                    if response.status_code != 200:
                        raise ConnectorSyncError(
                            message=f"Notion API error: {response.status_code} {response.text}",
                        )

                    data = response.json()
                    results = data.get("results", [])

                    for page in results:
                        page_id = page.get("id", "")
                        title_parts = []
                        properties = page.get("properties", {})
                        for prop in properties.values():
                            if prop.get("type") == "title":
                                for title_item in prop.get("title", []):
                                    title_parts.append(title_item.get("plain_text", ""))
                        title = " ".join(title_parts) if title_parts else page_id

                        # Fetch page content via blocks endpoint
                        blocks_url = f"https://api.notion.com/v1/blocks/{page_id}/children"
                        blocks_response = await client.get(
                            blocks_url,
                            headers=headers,
                            params={"page_size": "100"},
                        )

                        content_text = ""
                        if blocks_response.status_code == 200:
                            blocks_data = blocks_response.json()
                            text_parts: list[str] = []
                            for block in blocks_data.get("results", []):
                                block_type = block.get("type", "")
                                block_content = block.get(block_type, {})
                                rich_texts = block_content.get("rich_text", [])
                                for rt in rich_texts:
                                    text_parts.append(rt.get("plain_text", ""))
                            content_text = "\n".join(text_parts)
                        else:
                            logger.warning(
                                "Failed to fetch blocks for page %s: %s",
                                page_id,
                                blocks_response.status_code,
                            )

                        documents.append({
                            "filename": f"{title}.md",
                            "content": content_text.encode("utf-8"),
                            "source": "notion",
                        })

                    if not data.get("has_more", False):
                        break
                    start_cursor = data.get("next_cursor")
                    if start_cursor is None:
                        break

            logger.info(
                "Fetched %d documents from Notion for workspace %s",
                len(documents),
                workspace_id,
            )
            return documents

        except ConnectorSyncError:
            raise
        except Exception as exc:
            logger.error(
                "Notion sync failed for workspace %s: %s",
                workspace_id,
                exc,
            )
            raise ConnectorSyncError(
                message=f"Notion sync failed: {exc}",
            ) from exc


_workers: dict[ConnectorType, BaseConnectorWorker] = {}


def get_connector_worker(connector_type: ConnectorType) -> BaseConnectorWorker:
    """Factory function returning a connector worker for the given type."""
    if connector_type not in _workers:
        if connector_type == ConnectorType.GOOGLE_DRIVE:
            _workers[connector_type] = GoogleDriveWorker()
        elif connector_type == ConnectorType.NOTION:
            _workers[connector_type] = NotionWorker()
        else:
            raise ConnectorSyncError(
                message=f"Unsupported connector type: {connector_type}",
            )
    return _workers[connector_type]
