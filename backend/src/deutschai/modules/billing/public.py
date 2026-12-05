"""What other modules may use from billing (ADR-001).

Modules that do metered work take a ``Meter`` dependency: ``await meter.check(kind)`` before
the work (402 ``quota_exceeded`` only while ``billing_enforced`` is on) and
``await meter.record(kind)`` in the same transaction as the saved result.
"""

import uuid
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime
from typing import Annotated

from fastapi import Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.catalog import load_plans
from deutschai.modules.billing.entitlements import STORE_PROVIDERS, Entitlements, live
from deutschai.modules.billing.gst import split_inclusive
from deutschai.modules.billing.models import (
    Checkout,
    CheckoutStatus,
    Invoice,
    Payment,
    PaymentStatus,
    PlanKind,
    Refund,
    RefundStatus,
    Subscription,
    SubscriptionStatus,
)
from deutschai.modules.identity import CurrentUser
from deutschai.platform.config import Settings, get_settings
from deutschai.platform.db import DbSession
from deutschai.platform.runtime import EffectiveSettings

__all__ = [
    "BillingFacts",
    "DeletionBilling",
    "Meter",
    "PlanSummary",
    "UsageMeter",
    "billing_facts",
    "deletion_billing",
    "paying_user_ids",
    "plan_summary",
    "record_usage",
    "stop_renewal_for_deletion",
]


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


# --- product analytics (docs/ANALYTICS.md) ----------------------------------------------------


@dataclass
class BillingFacts:
    checkouts_started: int = 0
    checkouts_paid: int = 0
    purchases: int = 0  # payments taken (first purchases and renewals)
    refunds: int = 0  # refunds completed
    # Paise, GST taken out and refunds subtracted, per plan; and who paid for each plan.
    net_revenue_by_plan: dict[str, int] = field(default_factory=dict)
    payers_by_plan: dict[str, set[uuid.UUID]] = field(default_factory=dict)


async def billing_facts(session: AsyncSession, since: datetime, until: datetime) -> BillingFacts:
    """Checkouts, purchases, refunds and net revenue in a period."""
    facts = BillingFacts()
    rows = await session.execute(
        select(Checkout.status, func.count())
        .where(Checkout.created_at >= since, Checkout.created_at < until)
        .group_by(Checkout.status)
    )
    for status, n in rows.all():
        facts.checkouts_started += int(n)
        if status is CheckoutStatus.PAID:
            facts.checkouts_paid += int(n)
    plans = {p.code: p for p in await load_plans(session)}
    payments = await session.scalars(
        select(Payment).where(
            Payment.paid_at >= since,
            Payment.paid_at < until,
            Payment.status.in_([PaymentStatus.SUCCEEDED, PaymentStatus.REFUNDED]),
        )
    )
    revenue: dict[str, int] = defaultdict(int)
    payers: dict[str, set[uuid.UUID]] = defaultdict(set)
    for p in payments:
        facts.purchases += 1
        code = p.plan_code or "unknown"
        rate = plans[code].gst_rate_bp if code in plans else 1800
        kept = p.amount_minor - p.refunded_minor
        revenue[code] += split_inclusive(
            kept, rate, buyer_state="00", seller_state=None
        ).taxable_minor
        payers[code].add(p.user_id)
    facts.net_revenue_by_plan = dict(revenue)
    facts.payers_by_plan = dict(payers)
    facts.refunds = int(
        await session.scalar(
            select(func.count())
            .select_from(Refund)
            .where(
                Refund.status == RefundStatus.REFUNDED,
                Refund.updated_at >= since,
                Refund.updated_at < until,
            )
        )
        or 0
    )
    return facts


async def paying_user_ids(session: AsyncSession, at: datetime) -> set[uuid.UUID]:
    """Learners with a paid plan (subscription or pass, any channel) at a time. Plans given
    by support are not paid."""
    paid = {p.code for p in await load_plans(session) if p.kind is not PlanKind.FREE}
    subs = await session.scalars(
        select(Subscription).where(
            Subscription.status.in_([SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE]),
            Subscription.current_period_start <= at,
        )
    )
    return {s.user_id for s in subs if s.plan_code in paid and live(s, at)}


@dataclass(frozen=True)
class DeletionBilling:
    """What deleting the account means for the learner's plan and invoices."""

    plan_name: str | None  # the live plan, if any
    access_until: datetime | None
    renews: bool  # a web renewal, cancelled by the deletion
    store_manage_url: str | None  # set when a store plan must be cancelled in the store first
    invoices_kept: int  # kept for tax law, no longer linked to the account


async def deletion_billing(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID
) -> DeletionBilling:
    # Imported here: the service reaches engagement and exams, which import this module.
    from deutschai.modules.billing.service import BillingService, store_manage_url

    sub = await BillingService(session, settings).live_subscription(user_id)
    invoices = await session.scalar(
        select(func.count()).select_from(Invoice).where(Invoice.user_id == user_id)
    )
    names = {p.code: p.name for p in await load_plans(session)}
    store = sub is not None and sub.auto_renews and sub.provider in STORE_PROVIDERS
    return DeletionBilling(
        plan_name=names.get(sub.plan_code, sub.plan_code) if sub else None,
        access_until=sub.current_period_end if sub else None,
        renews=bool(sub and sub.auto_renews and not store),
        store_manage_url=store_manage_url(settings, sub) if sub and store else None,
        invoices_kept=int(invoices or 0),
    )


async def stop_renewal_for_deletion(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID
) -> None:
    from deutschai.modules.billing.service import BillingService

    await BillingService(session, settings).stop_renewal_for_deletion(user_id)
