"""Rate limits and circuit breakers (Redis; an in-memory version backs the unit tests).

Redis is never the source of truth: if it is flushed, limits and breakers simply start
again. Spending is checked against the Postgres call ledger instead.
"""

import time
import uuid
from typing import Protocol

from redis.asyncio import Redis


class Limits(Protocol):
    async def take_user_request(self, user_id: uuid.UUID, per_minute: int) -> float | None:
        """Counts one request. Returns seconds to wait if the user is over the limit."""
        ...

    async def breaker_open(self, route: str) -> bool: ...

    async def breaker_failure(self, route: str, threshold: int, open_seconds: int) -> bool:
        """Counts a failure; returns True if this failure opened the breaker."""
        ...

    async def breaker_success(self, route: str) -> None: ...


class RedisLimits:
    def __init__(self, redis: Redis) -> None:
        self.redis = redis

    async def take_user_request(self, user_id: uuid.UUID, per_minute: int) -> float | None:
        window = int(time.time() // 60)
        key = f"ai:rate:{user_id}:{window}"
        async with self.redis.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, 120)
            count, _ = await pipe.execute()
        if int(count) > per_minute:
            return float(60 - time.time() % 60)
        return None

    async def breaker_open(self, route: str) -> bool:
        return bool(await self.redis.exists(f"ai:breaker:open:{route}"))

    async def breaker_failure(self, route: str, threshold: int, open_seconds: int) -> bool:
        key = f"ai:breaker:failures:{route}"
        async with self.redis.pipeline(transaction=True) as pipe:
            pipe.incr(key)
            pipe.expire(key, open_seconds * 2)
            failures, _ = await pipe.execute()
        if int(failures) >= threshold:
            await self.redis.set(f"ai:breaker:open:{route}", "1", ex=open_seconds)
            await self.redis.delete(key)
            return True
        return False

    async def breaker_success(self, route: str) -> None:
        await self.redis.delete(f"ai:breaker:failures:{route}")


class MemoryLimits:
    """Same behaviour without Redis, with an injectable clock."""

    def __init__(self, clock: "Clock | None" = None) -> None:
        self.clock = clock or time.monotonic
        self.requests: dict[tuple[uuid.UUID, int], int] = {}
        self.failures: dict[str, int] = {}
        self.open_until: dict[str, float] = {}

    async def take_user_request(self, user_id: uuid.UUID, per_minute: int) -> float | None:
        now = self.clock()
        key = (user_id, int(now // 60))
        self.requests[key] = self.requests.get(key, 0) + 1
        return float(60 - now % 60) if self.requests[key] > per_minute else None

    async def breaker_open(self, route: str) -> bool:
        return self.open_until.get(route, 0) > self.clock()

    async def breaker_failure(self, route: str, threshold: int, open_seconds: int) -> bool:
        self.failures[route] = self.failures.get(route, 0) + 1
        if self.failures[route] >= threshold:
            self.open_until[route] = self.clock() + open_seconds
            self.failures[route] = 0
            return True
        return False

    async def breaker_success(self, route: str) -> None:
        self.failures.pop(route, None)


class Clock(Protocol):
    def __call__(self) -> float: ...
