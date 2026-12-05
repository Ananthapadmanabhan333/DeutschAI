"""Every scheduled job runs against a real database (deutschai.scheduler)."""

import asyncio
from datetime import UTC, datetime

from deutschai.platform.config import Settings
from deutschai.platform.db import Database
from deutschai.scheduler import JOBS, Context, run_job
from tests.integration.conftest import World


def test_every_job_runs(world: World, integration_settings: Settings) -> None:
    world.user()  # a learner with a profile, so the jobs have someone to look at

    async def run_all() -> list[bool]:
        ctx = Context(integration_settings, Database(integration_settings))
        try:
            return [await run_job(ctx, job, datetime.now(UTC)) for job in JOBS]
        finally:
            await ctx.database.dispose()

    assert asyncio.run(run_all()) == [True] * len(JOBS)
