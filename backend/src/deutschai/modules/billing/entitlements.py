"""Which plan a learner has now, and how much of each allowance is left (PRD SUB-FR-06, 07).

One entitlement per account, whatever the channel (SUB-FR-06): it is worked out from the
learner's live subscription or pass (web or store), any plan support gave them, and otherwise
the free plan. Usage is metered against the plan's allowances in the billing time zone; bought
credits (add-ons) are used once the allowance is spent. Limits refuse use only while the
``billing_enforced`` setting is on; usage is recorded either way.
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.catalog import USAGE_KINDS, Period, allowance, load_plans
from deutschai.modules.billing.models import (
    Credit,
    Grant,
    Plan,
    PlanKind,
    Provider,
    Subscription,
    SubscriptionStatus,
    UsageEvent,
)
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError

Source = Literal["free", "subscription", "pass", "grant"]
MeterState = Literal["ok", "warning", "exhausted", "unlimited"]
STORE_PROVIDERS = (Provider.GOOGLE_PLAY, Provider.APP_STORE)
WARNING_AT = 0.8  # PRD SUB-FR-07: warn at 80% and 100%


@dataclass(frozen=True)
class Entitlement:
    plan: Plan
    source: Source
    subscription: Subscription | None = None
    grant: Grant | None = None

    @property
    def ends_at(self) -> datetime | None:
        if self.subscription is not None:
            return self.subscription.current_period_end
        return self.grant.ends_at if self.grant is not None else None

    @property
    def renews(self) -> bool:
        return self.subscription is not None and self.subscription.auto_renews

    @property
    def past_due(self) -> bool:
        return (
            self.subscription is not None
            and self.subscription.status is SubscriptionStatus.PAST_DUE
        )


def live(sub: Subscription, now: datetime) -> bool:
    """A subscription or pass gives access during its period, and for a grace period after a
    failed renewal. A cancelled one keeps access until the period ends (it stays active)."""
    if sub.status is SubscriptionStatus.ACTIVE:
        return sub.current_period_end > now
    if sub.status is SubscriptionStatus.PAST_DUE:
        return sub.grace_until is not None and sub.grace_until > now
    return False


def choose(
    plans: Sequence[Plan],
    subscriptions: Sequence[Subscription],
    grants: Sequence[Grant],
    now: datetime,
) -> Entitlement:
    """The best plan the learner has now (pure). Plans rank by their catalogue order."""
    by_code = {p.code: p for p in plans}
    free = by_code.get("free") or next(p for p in plans if p.kind is PlanKind.FREE)
    best = Entitlement(free, "free")
    for sub in subscriptions:
        plan = by_code.get(sub.plan_code)
        if plan is None or not live(sub, now) or plan.sort <= best.plan.sort:
            continue
        best = Entitlement(plan, "pass" if plan.kind is PlanKind.PASS else "subscription", sub)
    for grant in grants:
        plan = by_code.get(grant.plan_code)
        if (
            plan is None
            or grant.revoked_at is not None
            or not grant.starts_at <= now < grant.ends_at
            or plan.sort <= best.plan.sort
        ):
            continue
        best = Entitlement(plan, "grant", grant=grant)
    return best


def window(per: Period, now: datetime, tz: ZoneInfo) -> tuple[datetime | None, datetime | None]:
    """The current allowance window: (start, reset time), both None for lifetime allowances.
    Days start at midnight, weeks on Monday and months on the 1st, in the billing time zone."""
    if per == "lifetime":
        return None, None
    local = now.astimezone(tz)
    midnight = local.replace(hour=0, minute=0, second=0, microsecond=0)
    if per == "day":
        start, end = midnight, midnight + timedelta(days=1)
    elif per == "week":
        start = midnight - timedelta(days=local.weekday())
        end = start + timedelta(days=7)
    else:
        start = midnight.replace(day=1)
        end = (start + timedelta(days=32)).replace(day=1)
    # Rebuild from local wall time so a DST change (none in India) can't shift the boundary.
    # Kept in the billing time zone, so the reset date reads right ("1 Jan", not "31 Dec").
    return start.replace(tzinfo=None).replace(tzinfo=tz), end.replace(tzinfo=None).replace(
        tzinfo=tz
    )


def meter_state(used: int, limit: int | None, credits: int) -> MeterState:
    """Unlimited; exhausted when the allowance and credits are spent; a warning from 80% of
    the allowance (PRD SUB-FR-07); otherwise ok (also while bought credits are being used)."""
    if limit is None:
        return "unlimited"
    if used >= limit:
        return "ok" if credits > 0 else "exhausted"
    return "warning" if used >= WARNING_AT * limit else "ok"


@dataclass(frozen=True)
class Meter:
    kind: str
    label: str
    limit: int | None  # None: not limited by the plan
    per: Period | None
    per_item: bool  # the limit applies to each item (a mock section per exam)
    used: int  # from the plan's allowance in this window
    credits: int  # bought credits left
    resets_at: datetime | None
    state: MeterState

    @property
    def remaining(self) -> int | None:
        if self.limit is None:
            return None
        return max(0, self.limit - self.used) + self.credits


_RESET_PHRASE = {
    "day": "at midnight",
    "week": "on Monday",
    "month": "on the 1st of next month",
}


def quota_error(meter: Meter) -> AppError:
    kind = USAGE_KINDS[meter.kind]
    # Mid-sentence: "writing corrections", but "AI tutor messages" keeps its acronym.
    label = kind.label if kind.label[1:2].isupper() else kind.label[0].lower() + kind.label[1:]
    if meter.limit == 0:
        title = f"{kind.label} aren't part of your plan"
        rest = "Add-ons on the Plans page include them."
    elif meter.per in _RESET_PHRASE:
        this = {"day": "today's", "week": "this week's", "month": "this month's"}[meter.per]
        title = f"You've used {this} {label}"
        rest = (
            f"They reset {_RESET_PHRASE[meter.per]} (India time). Paid plans and add-ons "
            "include more."
        )
    else:
        title = f"You've used the {label} in your plan"
        rest = "Paid plans and add-ons include more."
    # The detail stands on its own: apps often show only the detail.
    detail = f"{title}. {rest}"
    return AppError(
        status=402,
        code="quota_exceeded",
        title=title,
        detail=detail,
        extra={
            "kind": meter.kind,
            "limit": meter.limit,
            "per": meter.per,
            "resets_at": meter.resets_at.isoformat() if meter.resets_at else None,
        },
    )


class Entitlements:
    """Entitlement and metering for one learner."""

    def __init__(
        self,
        session: AsyncSession,
        user_id: uuid.UUID,
        settings: Settings,
        now: datetime | None = None,
    ) -> None:
        self.session = session
        self.user_id = user_id
        self.settings = settings
        self.now = now or datetime.now(UTC)
        self.tz = ZoneInfo(settings.billing_timezone)
        self._current: Entitlement | None = None

    async def current(self) -> Entitlement:
        if self._current is None:
            plans = await load_plans(self.session)
            subs = await self.session.scalars(
                select(Subscription).where(
                    Subscription.user_id == self.user_id,
                    Subscription.status.in_(
                        [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE]
                    ),
                )
            )
            grants = await self.session.scalars(
                select(Grant).where(
                    Grant.user_id == self.user_id,
                    Grant.revoked_at.is_(None),
                    Grant.ends_at > self.now,
                )
            )
            self._current = choose(plans, list(subs), list(grants), self.now)
        return self._current

    async def credits_left(self, kind: str) -> int:
        total = await self.session.scalar(
            select(func.coalesce(func.sum(Credit.amount - Credit.used), 0)).where(
                *self._usable_credits(kind)
            )
        )
        return int(total or 0)

    def _usable_credits(self, kind: str) -> list[ColumnElement[bool]]:
        return [
            Credit.user_id == self.user_id,
            Credit.kind == kind,
            Credit.revoked_at.is_(None),
            Credit.used < Credit.amount,
            or_(Credit.expires_at.is_(None), Credit.expires_at > self.now),
        ]

    async def meter(self, kind: str, scope: str | None = None) -> Meter:
        ent = await self.current()
        rule = allowance(ent.plan, kind)
        credits = await self.credits_left(kind)
        if rule is None:
            label = USAGE_KINDS[kind].label
            return Meter(kind, label, None, None, False, 0, credits, None, "unlimited")
        per: Period = rule.get("per", "lifetime")
        limit = int(rule.get("limit", 0))
        per_item = bool(rule.get("by_scope"))
        start, reset = window(per, self.now, self.tz)
        stmt = select(
            func.coalesce(func.sum(UsageEvent.amount - UsageEvent.from_credits), 0)
        ).where(UsageEvent.user_id == self.user_id, UsageEvent.kind == kind)
        if start is not None:
            stmt = stmt.where(UsageEvent.occurred_at >= start)
        if per_item:
            stmt = stmt.where(UsageEvent.scope == scope)
        used = int(await self.session.scalar(stmt) or 0)
        return Meter(
            kind,
            USAGE_KINDS[kind].label,
            limit,
            per,
            per_item,
            used,
            credits,
            reset,
            meter_state(used, limit, credits),
        )

    async def meters(self) -> list[Meter]:
        """Every meter at once: one query for credits and one for usage, whatever the number
        of kinds (the plan page and support view load this on every visit)."""
        ent = await self.current()
        credit_rows = await self.session.execute(
            select(Credit.kind, func.sum(Credit.amount - Credit.used))
            .where(
                Credit.user_id == self.user_id,
                Credit.revoked_at.is_(None),
                Credit.used < Credit.amount,
                or_(Credit.expires_at.is_(None), Credit.expires_at > self.now),
            )
            .group_by(Credit.kind)
        )
        credits = {kind: int(n or 0) for kind, n in credit_rows.all()}
        rules = {kind: allowance(ent.plan, kind) for kind in USAGE_KINDS}
        windows: dict[str, tuple[datetime | None, datetime | None]] = {}
        columns = []
        for kind, rule in rules.items():
            if rule is None:
                continue
            windows[kind] = window(rule.get("per", "lifetime"), self.now, self.tz)
            if rule.get("by_scope"):
                continue  # counted per item, when one is named (see meter)
            start = windows[kind][0]
            condition = UsageEvent.kind == kind
            if start is not None:
                condition = condition & (UsageEvent.occurred_at >= start)
            used_sum = func.sum(UsageEvent.amount - UsageEvent.from_credits).filter(condition)
            columns.append(func.coalesce(used_sum, 0).label(kind))
        used: dict[str, int] = {}
        if columns:
            row = (
                await self.session.execute(
                    select(*columns).where(UsageEvent.user_id == self.user_id)
                )
            ).one()
            used = {kind: int(value or 0) for kind, value in row._mapping.items()}
        out = []
        for kind, info in USAGE_KINDS.items():
            rule = rules[kind]
            left = credits.get(kind, 0)
            if rule is None:
                out.append(Meter(kind, info.label, None, None, False, 0, left, None, "unlimited"))
                continue
            limit = int(rule.get("limit", 0))
            n = used.get(kind, 0)
            out.append(
                Meter(
                    kind,
                    info.label,
                    limit,
                    rule.get("per", "lifetime"),
                    bool(rule.get("by_scope")),
                    n,
                    left,
                    windows[kind][1],
                    meter_state(n, limit, left),
                )
            )
        return out

    async def check(self, kind: str, amount: int = 1, scope: str | None = None) -> Meter:
        """Refuses (402 quota_exceeded) when enforcement is on and the plan's allowance plus
        bought credits can't cover ``amount``."""
        meter = await self.meter(kind, scope)
        if (
            self.settings.billing_enforced
            and meter.remaining is not None
            and meter.remaining < amount
        ):
            raise quota_error(meter)
        return meter

    async def record(self, kind: str, amount: int = 1, scope: str | None = None) -> UsageEvent:
        """Records use: the plan's allowance first, then bought credits (soonest to expire
        first). Use beyond both is still recorded (it already happened). The caller commits."""
        if kind not in USAGE_KINDS:
            raise ValueError(f"unknown usage kind {kind}")
        meter = await self.meter(kind, scope)
        from_credits = 0
        if meter.limit is not None:
            over = amount - max(0, meter.limit - meter.used)
            if over > 0:
                from_credits = await self._take_credits(kind, over)
        event = UsageEvent(
            user_id=self.user_id,
            kind=kind,
            amount=amount,
            from_credits=from_credits,
            scope=scope,
            occurred_at=self.now,
        )
        self.session.add(event)
        await self.session.flush()
        return event

    async def _take_credits(self, kind: str, wanted: int) -> int:
        rows = await self.session.scalars(
            select(Credit)
            .where(*self._usable_credits(kind))
            .order_by(Credit.expires_at.asc().nulls_last(), Credit.created_at)
            .with_for_update()
        )
        taken = 0
        for credit in rows:
            step = min(credit.amount - credit.used, wanted - taken)
            credit.used += step
            taken += step
            if taken == wanted:
                break
        return taken
