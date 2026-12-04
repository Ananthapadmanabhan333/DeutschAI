"""Creates today's reminders and pushes them (docs/OFFLINE.md).

    uv run --env-file .env python -m deutschai.reminders

Run once a day until the scheduler exists. Each reminder is created at most once per learner
per day, so running it again does nothing new.
"""

import asyncio
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.modules.engagement.push import push_sender, send_reminders
from deutschai.platform.config import get_settings
from deutschai.platform.db import engine_options


async def main() -> None:
    settings = get_settings()
    url, options = engine_options(settings)
    engine = create_async_engine(url, **options)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            sent = await send_reminders(session, settings, push_sender(settings), datetime.now(UTC))
        print(f"Created {sent} reminders (push delivery: {settings.push_provider}).")
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
