"""Billing housekeeping (docs/BILLING.md): sandbox renewals, expiry after cancellation or a
failed renewal's grace period, renewal reminders, stale checkouts and reconciliation flags.

    uv run --env-file .env python -m deutschai.billing_jobs

The scheduler runs it hourly (``python -m deutschai.scheduler``); every step is safe to
repeat.
"""

import asyncio

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.modules.billing.jobs import run_all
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
            current = await RuntimeConfig(
                settings, config_loader(async_sessionmaker(engine))
            ).settings()
            report = await run_all(session, current)
        print(
            f"Sandbox renewals {report.sandbox_renewals}, expired {report.expired}, reminders "
            f"{report.reminders}, stale checkouts closed {report.checkouts_closed}, events "
            f"needing attention {report.attention}."
        )
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
