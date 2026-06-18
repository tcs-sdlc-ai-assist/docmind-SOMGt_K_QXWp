import asyncio
import logging
from urllib.parse import urlparse

import boto3
from botocore.exceptions import ClientError

from backend.app.core.config import Settings, get_settings
from backend.app.core.exceptions import DocumentUploadError, SourceViewError

logger = logging.getLogger(__name__)


class S3StorageService:
    """Service for managing file storage in AWS S3."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client = boto3.client(
            "s3",
            region_name=settings.S3_REGION,
            aws_access_key_id=settings.S3_ACCESS_KEY,
            aws_secret_access_key=settings.S3_SECRET_KEY,
        )
        self._bucket = settings.S3_BUCKET

    def _parse_s3_url(self, file_url: str) -> tuple[str, str]:
        """Parse an s3:// URL into (bucket, key)."""
        parsed = urlparse(file_url)
        if parsed.scheme != "s3":
            raise ValueError(f"Invalid S3 URL scheme: {file_url}")
        bucket = parsed.netloc
        key = parsed.path.lstrip("/")
        return bucket, key

    async def upload_file(
        self,
        workspace_id: str,
        document_id: str,
        file_content: bytes,
        filename: str,
    ) -> str:
        """Upload a file to S3 and return the s3:// URL."""
        key = f"{workspace_id}/{document_id}/{filename}"
        try:
            await asyncio.to_thread(
                self._client.put_object,
                Bucket=self._bucket,
                Key=key,
                Body=file_content,
            )
            s3_url = f"s3://{self._bucket}/{key}"
            logger.info("Uploaded file to %s", s3_url)
            return s3_url
        except ClientError as exc:
            logger.error("Failed to upload file %s: %s", key, exc)
            raise DocumentUploadError(
                message=f"Failed to upload file '{filename}': {exc}"
            ) from exc

    async def download_file(
        self,
        workspace_id: str,
        document_id: str,
        filename: str,
    ) -> bytes:
        """Download a file from S3 and return its content as bytes."""
        key = f"{workspace_id}/{document_id}/{filename}"
        try:
            response = await asyncio.to_thread(
                self._client.get_object,
                Bucket=self._bucket,
                Key=key,
            )
            body = await asyncio.to_thread(response["Body"].read)
            logger.info("Downloaded file from s3://%s/%s", self._bucket, key)
            return body
        except ClientError as exc:
            logger.error("Failed to download file %s: %s", key, exc)
            raise SourceViewError(
                message=f"Failed to download file '{filename}': {exc}"
            ) from exc

    async def generate_signed_url(
        self,
        file_url: str,
        expires_in: int = 600,
    ) -> str:
        """Generate a presigned GET URL for an S3 object."""
        try:
            bucket, key = self._parse_s3_url(file_url)
            presigned_url: str = await asyncio.to_thread(
                self._client.generate_presigned_url,
                "get_object",
                Params={"Bucket": bucket, "Key": key},
                ExpiresIn=expires_in,
            )
            logger.info("Generated presigned URL for %s", file_url)
            return presigned_url
        except (ClientError, ValueError) as exc:
            logger.error("Failed to generate presigned URL for %s: %s", file_url, exc)
            raise SourceViewError(
                message=f"Failed to generate presigned URL: {exc}"
            ) from exc

    async def delete_file(self, file_url: str) -> None:
        """Delete an object from S3."""
        try:
            bucket, key = self._parse_s3_url(file_url)
            await asyncio.to_thread(
                self._client.delete_object,
                Bucket=bucket,
                Key=key,
            )
            logger.info("Deleted file %s", file_url)
        except (ClientError, ValueError) as exc:
            logger.error("Failed to delete file %s: %s", file_url, exc)
            raise SourceViewError(
                message=f"Failed to delete file: {exc}"
            ) from exc


def get_storage_service() -> S3StorageService:
    """Factory function returning an S3StorageService instance."""
    return S3StorageService(settings=get_settings())
