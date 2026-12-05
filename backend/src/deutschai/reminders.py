"""Sends the learning reminders due now and the Monday weekly summaries, and pushes them
(docs/MOTIVATION.md, docs/ANALYTICS.md).

    uv run --env-file .env python -m deutschai.reminders

The scheduler runs it hourly (``python -m deutschai.scheduler``). Each learner's reminder goes
out at the first run after their chosen time, outside quiet hours, at most once a day (every
third day with "fewer").
"""

import asyncio
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.modules.engagement.push import push_sender, send_reminders
from deutschai.modules.engagement.weekly import send_weekly_summaries
from deutschai.modules.ops.config import config_loader
from deutschai.platform.config import get_settings
from deutschai.platform.db import engine_options
from deutschai.platform.runtime import RuntimeConfig


async def main() -> None:
    settings = get_settings()
    url, options = engine_options(settings)
    engine = create_async_engine(url, **options)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            # The streak rules use the console's settings (docs/OPERATIONS.md).
            current = await RuntimeConfig(
                settings, config_loader(async_sessionmaker(engine))
            ).settings()
            now = datetime.now(UTC)
            sent = await send_reminders(session, current, push_sender(settings), now)
            weekly = await send_weekly_summaries(session, current, push_sender(settings), now)
        print(
            f"Created {sent} reminders and {weekly} weekly summaries "
            f"(push delivery: {settings.push_provider})."
        )
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
