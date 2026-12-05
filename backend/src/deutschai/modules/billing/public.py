"""What other modules may use from billing (ADR-001).

Modules that do metered work take a ``Meter`` dependency: ``await meter.check(kind)`` before
the work (402 ``quota_exceeded`` only while ``billing_enforced`` is on) and
``await meter.record(kind)`` in the same transaction as the saved result.
"""

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.entitlements import Entitlements
from deutschai.modules.identity import CurrentUser
from deutschai.platform.config import Settings, get_settings
from deutschai.platform.db import DbSession
from deutschai.platform.runtime import EffectiveSettings

__all__ = ["Meter", "PlanSummary", "UsageMeter", "plan_summary", "record_usage"]


class UsageMeter:
    """Metering for one learner in one request."""

    def __init__(self, session: AsyncSession, user_id: uuid.UUID, settings: Settings) -> None:
        self._entitlements = Entitlements(session, user_id, settings)

    async def check(self, kind: str, amount: int = 1, scope: str | None = None) -> None:
        await self._entitlements.check(kind, amount, scope)

    async def record(self, kind: str, amount: int = 1, scope: str | None = None) -> None:
        await self._entitlements.record(kind, amount, scope)


async def record_usage(
    session: AsyncSession,
    user_id: uuid.UUID,
    kind: str,
    amount: int = 1,
    scope: str | None = None,
    settings: Settings | None = None,
) -> None:
    """Records use finished outside the learner's request (an examiner completing a mock
    oral). The caller commits."""
    await Entitlements(session, user_id, settings or get_settings()).record(kind, amount, scope)


async def get_meter(
    user: CurrentUser, session: DbSession, settings: EffectiveSettings
) -> UsageMeter:
    return UsageMeter(session, user.user_id, settings)


Meter = Annotated[UsageMeter, Depends(get_meter)]


@dataclass(frozen=True)
class PlanSummary:
    plan_code: str
    plan_name: str
    source: str
    ends_at: datetime | None
    renews: bool
    past_due: bool


async def plan_summary(
    session: AsyncSession, user_id: uuid.UUID, settings: Settings
) -> PlanSummary:
    """The learner's current plan, for the support console."""
    ent = await Entitlements(session, user_id, settings).current()
    return PlanSummary(
        ent.plan.code, ent.plan.name, ent.source, ent.ends_at, ent.renews, ent.past_due
    )
