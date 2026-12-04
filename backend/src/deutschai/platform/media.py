"""Time-limited links to media files (listening lesson audio, docs/LISTENING.md).

An <audio> element streams with range requests and cannot send an Authorization header, so
the API hands out signed URLs instead: the asset id and an expiry, signed with HMAC-SHA256.
Published recordings never change, and the file's SHA-256 is its ETag. Expiries are rounded
up to the hour, so the same file keeps the same URL for a while and browsers and phones can
cache it.
"""

import hashlib
import hmac
import math
import uuid
from datetime import UTC, datetime
from typing import Any

from deutschai.platform.config import Settings, get_settings

LINK_HOURS = 6
_DEV_KEY = b"deutschai-local-media-signing-key"


def _key(settings: Settings) -> bytes:
    if settings.media_signing_key is not None:
        return settings.media_signing_key.get_secret_value().encode()
    return _DEV_KEY  # local and test only: the settings refuse this in staging and production


def signature(settings: Settings, asset_id: uuid.UUID, expires: int) -> str:
    message = f"audio.{asset_id}.{expires}".encode()
    return hmac.new(_key(settings), message, hashlib.sha256).hexdigest()[:32]


def audio_link(
    settings: Settings, asset_id: uuid.UUID, now: datetime | None = None
) -> tuple[str, datetime]:
    """A path relative to the API, and when it stops working."""
    now = now or datetime.now(UTC)
    expires = (math.ceil(now.timestamp() / 3600) + LINK_HOURS) * 3600
    sig = signature(settings, asset_id, expires)
    return (
        f"/v1/media/audio/{asset_id}?exp={expires}&sig={sig}",
        datetime.fromtimestamp(expires, UTC),
    )


def valid(
    settings: Settings,
    asset_id: uuid.UUID,
    expires: int,
    sig: str,
    now: datetime | None = None,
) -> bool:
    now = now or datetime.now(UTC)
    if expires < now.timestamp():
        return False
    return hmac.compare_digest(signature(settings, asset_id, expires), sig)


def sign_clip(payload: dict[str, Any], settings: Settings | None = None) -> dict[str, Any]:
    """A question payload with its audio clip's playback link added (for learners)."""
    clip = payload.get("audio")
    if not isinstance(clip, dict) or "asset_id" not in clip:
        return payload
    url, expires = audio_link(settings or get_settings(), uuid.UUID(str(clip["asset_id"])))
    return {**payload, "audio": {**clip, "url": url, "url_expires_at": expires.isoformat()}}
