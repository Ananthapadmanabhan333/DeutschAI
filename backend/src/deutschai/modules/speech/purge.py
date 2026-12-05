"""Deletes expired and orphaned speaking recordings (docs/SPEAKING.md). The scheduler runs it
hourly (``python -m deutschai.scheduler``); by hand:

uv run --env-file .env python -m deutschai.modules.speech.purge
"""

import asyncio
import sys
from datetime import UTC, datetime

from deutschai.modules.speech.service import purge_expired_recordings
from deutschai.platform.config import get_settings
from deutschai.platform.db import Database
from deutschai.platform.storage import build_object_store


async def main() -> int:
    settings = get_settings()
    database = Database(settings)
    store = build_object_store(settings, settings.speech_bucket)
    try:
        async with database.sessionmaker() as session:
            deleted = await purge_expired_recordings(session, store, datetime.now(UTC))
    finally:
        await database.dispose()
    print(f"deleted {deleted} recordings")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
