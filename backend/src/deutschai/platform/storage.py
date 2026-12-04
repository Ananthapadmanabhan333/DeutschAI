"""Private object storage for files such as speaking recordings (docs/SPEAKING.md).

Objects are reached only through the API, never by a public URL. Production uses S3 (with
server-side encryption); local development uses Supabase Storage's S3 endpoint; tests use
memory.
"""

import asyncio
from dataclasses import dataclass
from typing import Any, Protocol

from deutschai.platform.config import Settings


@dataclass(frozen=True)
class StoredObject:
    data: bytes
    content_type: str


class ObjectStore(Protocol):
    async def put(self, key: str, data: bytes, content_type: str) -> None: ...
    async def get(self, key: str) -> StoredObject | None: ...
    async def delete(self, key: str) -> None: ...
    async def keys(self, prefix: str) -> list[str]: ...


class MemoryObjectStore:
    def __init__(self) -> None:
        self.objects: dict[str, StoredObject] = {}

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        self.objects[key] = StoredObject(data, content_type)

    async def get(self, key: str) -> StoredObject | None:
        return self.objects.get(key)

    async def delete(self, key: str) -> None:
        self.objects.pop(key, None)

    async def keys(self, prefix: str) -> list[str]:
        return [k for k in self.objects if k.startswith(prefix)]


class S3ObjectStore:
    """boto3 is synchronous, so each call runs in a worker thread."""

    def __init__(self, settings: Settings, bucket: str) -> None:
        import boto3
        from botocore.config import Config

        secret = settings.s3_secret_access_key
        self._client: Any = boto3.client(
            "s3",
            endpoint_url=str(settings.s3_endpoint_url) if settings.s3_endpoint_url else None,
            region_name=settings.s3_region,
            aws_access_key_id=settings.s3_access_key_id,
            aws_secret_access_key=secret.get_secret_value() if secret else None,
            config=Config(
                s3={"addressing_style": "path"},
                retries={"max_attempts": 3},
                connect_timeout=5,
                read_timeout=30,
            ),
        )
        self._bucket = bucket
        self._encryption = settings.s3_server_side_encryption
        self._ready = False
        self._lock = asyncio.Lock()

    async def _ensure_bucket(self) -> None:
        if self._ready:
            return
        async with self._lock:
            if self._ready:
                return
            from botocore.exceptions import ClientError

            try:
                await asyncio.to_thread(self._client.head_bucket, Bucket=self._bucket)
            except ClientError:
                # New buckets are private: no public access is ever granted.
                await asyncio.to_thread(self._client.create_bucket, Bucket=self._bucket)
            self._ready = True

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        await self._ensure_bucket()
        extra: dict[str, Any] = {}
        if self._encryption:
            extra["ServerSideEncryption"] = self._encryption
        await asyncio.to_thread(
            self._client.put_object,
            Bucket=self._bucket,
            Key=key,
            Body=data,
            ContentType=content_type,
            **extra,
        )

    async def get(self, key: str) -> StoredObject | None:
        from botocore.exceptions import ClientError

        await self._ensure_bucket()
        try:
            response = await asyncio.to_thread(
                self._client.get_object, Bucket=self._bucket, Key=key
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") in {"NoSuchKey", "404", "NotFound"}:
                return None
            raise
        body = await asyncio.to_thread(response["Body"].read)
        return StoredObject(body, response.get("ContentType") or "application/octet-stream")

    async def delete(self, key: str) -> None:
        await self._ensure_bucket()
        await asyncio.to_thread(self._client.delete_object, Bucket=self._bucket, Key=key)

    async def keys(self, prefix: str) -> list[str]:
        await self._ensure_bucket()

        def run() -> list[str]:
            pages = self._client.get_paginator("list_objects_v2").paginate(
                Bucket=self._bucket, Prefix=prefix
            )
            return [o["Key"] for page in pages for o in page.get("Contents", [])]

        return await asyncio.to_thread(run)


def build_object_store(settings: Settings, bucket: str) -> ObjectStore:
    if settings.s3_access_key_id:
        return S3ObjectStore(settings, bucket)
    return MemoryObjectStore()
