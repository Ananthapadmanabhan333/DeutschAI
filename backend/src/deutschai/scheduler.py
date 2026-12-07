"""Runs the periodic jobs (docs/DEPLOYMENT.md, "Scheduler").

    uv run --env-file .env python -m deutschai.scheduler            # run forever
    uv run --env-file .env python -m deutschai.scheduler --once reminders
    uv run --env-file .env python -m deutschai.scheduler --list

One small process instead of Celery beat until the worker setup exists. Each job runs at its
minute (hourly) or at its day and hour (monthly), in UTC. Before running, the scheduler takes a
Redis lock for that job and time slot, so a second copy (two tasks overlapping during a deploy)
skips it; every job is also safe to repeat. A job that fails is logged and retried at its next
slot. The process writes a heartbeat to Redis every loop for monitoring.
"""

import argparse
import asyncio
import contextlib
import signal
import sys
import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from redis.asyncio import Redis

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.modules.billing.jobs import run_all as run_billing
from deutschai.modules.engagement.push import push_sender, send_reminders
from deutschai.modules.engagement.weekly import send_weekly_summaries
from deutschai.modules.exams.admin import ExamAdminService
from deutschai.modules.ops.config import config_loader
from deutschai.modules.speech.service import purge_expired_recordings
from deutschai.platform.config import Settings, get_settings
from deutschai.platform.db import Database
from deutschai.platform.error_tracking import init_error_tracking
from deutschai.platform.logging import configure_logging, get_logger
from deutschai.platform.redis import create_redis
from deutschai.platform.runtime import RuntimeConfig
from deutschai.platform.storage import build_object_store

log = get_logger("deutschai.scheduler")

HEARTBEAT_KEY = "scheduler:heartbeat"
LOCK_SECONDS = 6 * 3600  # longer than any slot is reused, shorter than a day
TICK_SECONDS = 20


@dataclass
class Context:
    settings: Settings
    database: Database

    async def effective_settings(self) -> Settings:
        """The settings with the console's runtime overrides applied (docs/OPERATIONS.md)."""
        return await RuntimeConfig(
            self.settings, config_loader(self.database.sessionmaker)
        ).settings()


JobFn = Callable[[Context, datetime], Awaitable[str]]


@dataclass(frozen=True)
class Job:
    name: str
    run: JobFn
    minute: int
    hour: int | None = None  # None: every hour
    day: int | None = None  # day of the month; None: every day
    describe: str = ""

    def slot(self, now: datetime) -> str | None:
        """The time slot this job is due in at ``now`` (UTC, to the minute), or None."""
        if now.minute != self.minute:
            return None
        if self.hour is not None and now.hour != self.hour:
            return None
        if self.day is not None and now.day != self.day:
            return None
        return now.strftime("%Y%m%d%H%M")

    @property
    def when(self) -> str:
        if self.day is not None:
            return f"monthly, day {self.day} at {self.hour:02d}:{self.minute:02d} UTC"
        if self.hour is not None:
            return f"daily at {self.hour:02d}:{self.minute:02d} UTC"
        return f"hourly at :{self.minute:02d}"


# --- jobs -------------------------------------------------------------------------------------


async def reminders(ctx: Context, now: datetime) -> str:
    settings = await ctx.effective_settings()
    sender = push_sender(ctx.settings)
    async with ctx.database.sessionmaker() as session:
        sent = await send_reminders(session, settings, sender, now)
        weekly = await send_weekly_summaries(session, settings, sender, now)
    return f"{sent} reminders, {weekly} weekly summaries"


async def billing(ctx: Context, now: datetime) -> str:
    settings = await ctx.effective_settings()
    async with ctx.database.sessionmaker() as session:
        r = await run_billing(session, settings, now)
    return (
        f"renewals {r.sandbox_renewals}, expired {r.expired}, reminders {r.reminders}, "
        f"stale checkouts {r.checkouts_closed}, attention {r.attention}"
    )


async def recordings(ctx: Context, now: datetime) -> str:
    store = build_object_store(ctx.settings, ctx.settings.speech_bucket)
    async with ctx.database.sessionmaker() as session:
        deleted = await purge_expired_recordings(session, store, now)
    return f"{deleted} recordings deleted"


async def calibration(ctx: Context, now: datetime) -> str:
    async with ctx.database.sessionmaker() as session:
        rows = await ExamAdminService(session, None).run_calibration()
    calibrated = sum(1 for r in rows if r.status == "calibrated")
    return f"{len(rows)} exam modules checked, {calibrated} calibrated"


JOBS: tuple[Job, ...] = (
    Job("reminders", reminders, minute=5, describe="learning reminders and weekly summaries"),
    Job("billing", billing, minute=15, describe="renewals, expiry, reminders, reconciliation"),
    Job("recordings", recordings, minute=25, describe="delete expired speaking recordings"),
    Job(
        "calibration",
        calibration,
        minute=30,
        hour=2,
        day=1,
        describe="mock-to-real exam calibration",
    ),
)
BY_NAME = {job.name: job for job in JOBS}


# --- running ----------------------------------------------------------------------------------


def capture_failure(job: str) -> None:
    """Sends the current exception to error tracking, when it is on."""
    try:
        import sentry_sdk
    except ImportError:  # pragma: no cover - installed with the app
        return
    with sentry_sdk.new_scope() as scope:
        scope.set_tag("job", job)
        sentry_sdk.capture_exception()


async def run_job(ctx: Context, job: Job, now: datetime) -> bool:
    """Runs one job, logging the outcome; returns whether it succeeded."""
    started = time.perf_counter()
    try:
        summary = await job.run(ctx, now)
    except Exception:
        capture_failure(job.name)
        log.exception(
            "job.failed",
            job=job.name,
            duration_ms=round((time.perf_counter() - started) * 1000, 1),
        )
        return False
    log.info(
        "job.completed",
        job=job.name,
        summary=summary,
        duration_ms=round((time.perf_counter() - started) * 1000, 1),
    )
    return True


async def claim(redis: Redis, job: Job, slot: str) -> bool:
    """Takes this job's lock for the slot; False if another scheduler has it. If Redis is
    unreachable the job runs anyway (every job is safe to repeat)."""
    try:
        return bool(
            await redis.set(f"scheduler:lock:{job.name}:{slot}", "1", nx=True, ex=LOCK_SECONDS)
        )
    except Exception:
        log.warning("scheduler.lock_unavailable", job=job.name)
        return True


async def tick(
    ctx: Context, redis: Redis, now: datetime, jobs: tuple[Job, ...] = JOBS
) -> list[str]:
    """Runs every job due at ``now`` that no other scheduler has claimed; returns their names."""
    ran = []
    for job in jobs:
        slot = job.slot(now)
        if slot and await claim(redis, job, slot):
            await run_job(ctx, job, now)
            ran.append(job.name)
    try:
        await redis.set(HEARTBEAT_KEY, now.isoformat(), ex=600)
    except Exception:
        log.warning("scheduler.heartbeat_unavailable")
    return ran


async def run_forever(ctx: Context, redis: Redis, stop: asyncio.Event) -> None:
    log.info("scheduler.started", jobs=[f"{j.name} ({j.when})" for j in JOBS])
    last_minute = ""
    while not stop.is_set():
        now = datetime.now(UTC).replace(second=0, microsecond=0)
        if now.strftime("%Y%m%d%H%M") != last_minute:
            last_minute = now.strftime("%Y%m%d%H%M")
            await tick(ctx, redis, now)
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(stop.wait(), timeout=TICK_SECONDS)
    log.info("scheduler.stopped")


async def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--once", choices=sorted(BY_NAME), help="run one job now and exit")
    group.add_argument("--list", action="store_true", help="list the jobs and their times")
    args = parser.parse_args(argv)
    if args.list:
        for job in JOBS:
            print(f"{job.name:<12} {job.when:<36} {job.describe}")
        return 0

    settings = get_settings()
    configure_logging(
        service="deutschai-scheduler",
        environment=settings.environment.value,
        level=settings.log_level,
        fmt=settings.log_format,
    )
    init_error_tracking(settings, "scheduler")
    ctx = Context(settings, Database(settings))
    redis = create_redis(settings)
    try:
        if args.once:
            return 0 if await run_job(ctx, BY_NAME[args.once], datetime.now(UTC)) else 1
        stop = asyncio.Event()
        loop = asyncio.get_running_loop()
        for sig in (signal.SIGINT, signal.SIGTERM):
            # Windows has no signal handlers here: Ctrl+C raises KeyboardInterrupt instead.
            with contextlib.suppress(NotImplementedError):
                loop.add_signal_handler(sig, stop.set)
        if redis is None:
            raise RuntimeError("DEUTSCHAI_REDIS_URL is required to run the scheduler loop")
        await run_forever(ctx, redis, stop)
        return 0
    finally:
        if redis is not None:
            await redis.aclose()
        await ctx.database.dispose()


if __name__ == "__main__":
    try:
        sys.exit(asyncio.run(main()))
    except KeyboardInterrupt:
        sys.exit(0)
