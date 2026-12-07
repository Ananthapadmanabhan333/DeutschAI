"""Private object storage for files such as speaking recordings (docs/SPEAKING.md).

Objects are reached only through the API, never by a public URL. Production uses S3 (with
server-side encryption); local development uses Supabase Storage's S3 endpoint; tests use
memory.
"""

import asyncio
from dataclasses import dataclass
from typing import Any, Protocol
from urllib.parse import quote

import httpx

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


class SupabaseObjectStore:
    """Private object storage over Supabase Storage's REST API using the service role key."""

    def __init__(self, settings: Settings, bucket: str) -> None:
        if settings.supabase_url is None or settings.supabase_service_role_key is None:
            raise ValueError("Supabase Storage requires supabase_url and supabase_service_role_key")
        base = str(settings.supabase_url).rstrip("/")
        self._base = f"{base}/storage/v1"
        token = settings.supabase_service_role_key.get_secret_value()
        self._headers = {
            "Authorization": f"Bearer {token}",
            "apikey": token,
        }
        self._bucket = bucket
        self._ready = False
        self._lock = asyncio.Lock()

    async def _ensure_bucket(self) -> None:
        if self._ready:
            return
        async with self._lock:
            if self._ready:
                return
            async with httpx.AsyncClient(timeout=15) as client:
                res = await client.get(
                    f"{self._base}/bucket/{quote(self._bucket, safe='')}",
                    headers=self._headers,
                )
                if res.status_code in (400, 404):
                    create = await client.post(
                        f"{self._base}/bucket",
                        headers={**self._headers, "Content-Type": "application/json"},
                        json={"id": self._bucket, "name": self._bucket, "public": False},
                    )
                    if create.status_code not in (200, 201, 400, 409):
                        create.raise_for_status()
                elif res.status_code != 200:
                    res.raise_for_status()
            self._ready = True

    def _object_url(self, key: str) -> str:
        encoded_key = quote(key.lstrip("/"), safe="/")
        return f"{self._base}/object/{quote(self._bucket, safe='')}/{encoded_key}"

    async def put(self, key: str, data: bytes, content_type: str) -> None:
        await self._ensure_bucket()
        async with httpx.AsyncClient(timeout=30) as client:
            res = await client.post(
                self._object_url(key),
                headers={
                    **self._headers,
                    "Content-Type": content_type,
                    "x-upsert": "true",
                },
                content=data,
            )
            res.raise_for_status()

    async def get(self, key: str) -> StoredObject | None:
        await self._ensure_bucket()
        async with httpx.AsyncClient(timeout=30) as client:
            res = await client.get(self._object_url(key), headers=self._headers)
            if res.status_code in (400, 404):
                return None
            res.raise_for_status()
            content_type = res.headers.get("content-type") or "application/octet-stream"
            return StoredObject(res.content, content_type.split(";", 1)[0].strip())

    async def delete(self, key: str) -> None:
        await self._ensure_bucket()
        async with httpx.AsyncClient(timeout=15) as client:
            res = await client.delete(self._object_url(key), headers=self._headers)
            if res.status_code not in (200, 204, 400, 404):
                res.raise_for_status()

    async def keys(self, prefix: str) -> list[str]:
        await self._ensure_bucket()
        clean = prefix.strip("/")
        folder = clean.rsplit("/", 1)[0] if "/" in clean else clean
        async with httpx.AsyncClient(timeout=20) as client:
            res = await client.post(
                f"{self._base}/object/list/{quote(self._bucket, safe='')}",
                headers={**self._headers, "Content-Type": "application/json"},
                json={"prefix": folder, "limit": 1000, "offset": 0},
            )
            if res.status_code in (400, 404):
                return []
            res.raise_for_status()
            items = res.json()
            out: list[str] = []
            for item in items:
                name = item.get("name")
                if not name:
                    continue
                full = f"{folder}/{name}" if folder else name
                if full.startswith(prefix):
                    out.append(full)
            return out


def build_object_store(settings: Settings, bucket: str) -> ObjectStore:
    if settings.uses_s3:
        return S3ObjectStore(settings, bucket)
    if settings.object_store == "supabase" or (
        settings.object_store is None
        and settings.supabase_url is not None
        and settings.supabase_service_role_key is not None
    ):
        return SupabaseObjectStore(settings, bucket)
    return MemoryObjectStore()
