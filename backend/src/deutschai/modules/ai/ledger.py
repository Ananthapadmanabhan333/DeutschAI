"""Recording calls and reading spend.

Calls are written in the gateway's own session and committed at once, so usage is recorded
even when the feature's own transaction later rolls back.
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Literal, Protocol

from sqlalchemy import Date, case, cast, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from deutschai.modules.ai.models import AiCall, CallStatus


def start_of_utc_day(now: datetime) -> datetime:
    return now.astimezone(UTC).replace(hour=0, minute=0, second=0, microsecond=0)


class Ledger(Protocol):
    async def record(self, calls: list[AiCall]) -> None: ...

    async def spent_since(self, since: datetime, user_id: uuid.UUID | None = None) -> Decimal:
        """Estimated USD spent since a moment, for one user or (None) for everyone."""
        ...


class DbLedger:
    def __init__(self, sessionmaker: async_sessionmaker[AsyncSession]) -> None:
        self.sessionmaker = sessionmaker

    async def record(self, calls: list[AiCall]) -> None:
        if not calls:
            return
        async with self.sessionmaker() as session:
            session.add_all(calls)
            await session.commit()

    async def spent_since(self, since: datetime, user_id: uuid.UUID | None = None) -> Decimal:
        stmt = select(func.coalesce(func.sum(AiCall.estimated_cost_usd), 0)).where(
            AiCall.created_at >= since
        )
        if user_id is not None:
            stmt = stmt.where(AiCall.user_id == user_id)
        async with self.sessionmaker() as session:
            return Decimal(await session.scalar(stmt) or 0)


class MemoryLedger:
    def __init__(self) -> None:
        self.calls: list[AiCall] = []

    async def record(self, calls: list[AiCall]) -> None:
        now = datetime.now(UTC)
        for call in calls:
            call.created_at = call.created_at or now
        self.calls.extend(calls)

    async def spent_since(self, since: datetime, user_id: uuid.UUID | None = None) -> Decimal:
        return sum(
            (
                c.estimated_cost_usd
                for c in self.calls
                if c.created_at >= since and (user_id is None or c.user_id == user_id)
            ),
            Decimal(0),
        )


# --- reporting ---------------------------------------------------------------------------------


@dataclass(frozen=True)
class UsageRow:
    key: str
    calls: int
    succeeded: int
    failed: int
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: Decimal
    avg_latency_ms: int


GroupBy = Literal["task", "model", "day", "feature", "status"]


async def usage_report(session: AsyncSession, days: int, group_by: GroupBy) -> list[UsageRow]:
    since = start_of_utc_day(datetime.now(UTC)) - timedelta(days=days - 1)
    key = {
        "task": AiCall.task,
        "model": AiCall.provider + ":" + AiCall.model,
        "day": func.to_char(cast(func.timezone("UTC", AiCall.created_at), Date), "YYYY-MM-DD"),
        "feature": AiCall.feature,
        "status": AiCall.status,
    }[group_by]
    ok = case((AiCall.status == CallStatus.OK, 1), else_=0)
    rows = await session.execute(
        select(
            key.label("key"),
            func.count(),
            func.sum(ok),
            func.sum(AiCall.input_tokens),
            func.sum(AiCall.output_tokens),
            func.sum(AiCall.estimated_cost_usd),
            func.avg(AiCall.latency_ms),
        )
        .where(AiCall.created_at >= since)
        .group_by(key)
        .order_by(key)
    )
    return [
        UsageRow(
            key=str(k),
            calls=int(n),
            succeeded=int(good or 0),
            failed=int(n) - int(good or 0),
            input_tokens=int(tin or 0),
            output_tokens=int(tout or 0),
            estimated_cost_usd=Decimal(cost or 0),
            avg_latency_ms=int(latency or 0),
        )
        for k, n, good, tin, tout, cost, latency in rows.all()
    ]
