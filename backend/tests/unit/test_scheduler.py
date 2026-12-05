"""The scheduler's timing, locking and failure handling (deutschai.scheduler)."""

from datetime import UTC, datetime
from typing import Any

from deutschai.scheduler import BY_NAME, JOBS, Context, Job, tick


class LockRedis:
    """Just enough Redis for SET NX EX, shared by two 'schedulers'."""

    def __init__(self) -> None:
        self.data: dict[str, str] = {}

    async def set(self, key: str, value: str, nx: bool = False, ex: int | None = None) -> bool:
        if nx and key in self.data:
            return False
        self.data[key] = value
        return True


class DownRedis:
    async def set(self, *args: Any, **kwargs: Any) -> bool:
        raise ConnectionError("down")


def at(day: int, hour: int, minute: int) -> datetime:
    return datetime(2027, 3, day, hour, minute, tzinfo=UTC)


def test_slots() -> None:
    hourly = BY_NAME["reminders"]
    assert hourly.slot(at(4, 10, 5)) == "202703041005"
    assert hourly.slot(at(4, 10, 6)) is None
    monthly = BY_NAME["calibration"]
    assert monthly.slot(at(1, 2, 30)) == "202703010230"
    assert monthly.slot(at(2, 2, 30)) is None
    assert monthly.slot(at(1, 3, 30)) is None
    assert {j.name for j in JOBS} == {"reminders", "billing", "recordings", "calibration"}
    # Jobs start at different minutes, so one slow job doesn't delay the next one's slot.
    assert len({(j.minute, j.hour) for j in JOBS}) == len(JOBS)


async def test_a_slot_runs_once_across_schedulers_and_failures_dont_stop_others() -> None:
    calls: list[str] = []

    async def ok(ctx: Context, now: datetime) -> str:
        calls.append("ok")
        return "fine"

    async def broken(ctx: Context, now: datetime) -> str:
        calls.append("broken")
        raise RuntimeError("boom")

    jobs = (Job("broken", broken, minute=0), Job("ok", ok, minute=0), Job("later", ok, minute=1))
    redis = LockRedis()
    ctx: Any = None
    assert await tick(ctx, redis, at(4, 10, 0), jobs) == ["broken", "ok"]
    # A second scheduler in the same minute (two tasks during a deploy) runs nothing.
    assert await tick(ctx, redis, at(4, 10, 0), jobs) == []
    assert calls == ["broken", "ok"]
    assert "scheduler:heartbeat" in redis.data
    # The next hour is a new slot.
    assert await tick(ctx, redis, at(4, 11, 0), jobs) == ["broken", "ok"]


async def test_jobs_still_run_when_redis_is_down() -> None:
    calls: list[str] = []

    async def ok(ctx: Context, now: datetime) -> str:
        calls.append("ok")
        return "fine"

    ctx: Any = None
    ran = await tick(ctx, DownRedis(), at(4, 10, 0), (Job("ok", ok, minute=0),))
    assert ran == ["ok"]
    assert calls == ["ok"]
