"""Scheduled billing work: renewal reminders, expiry, sandbox renewals, reconciliation.

Run by ``python -m deutschai.billing_jobs`` (hourly is enough; each step is idempotent).
"""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.catalog import load_plans
from deutschai.modules.billing.invoices import rupees
from deutschai.modules.billing.lifecycle import BILLING_URL, day, expire
from deutschai.modules.billing.models import (
    Checkout,
    CheckoutStatus,
    Provider,
    Subscription,
    SubscriptionStatus,
    WebhookEvent,
)
from deutschai.modules.billing.service import BillingService
from deutschai.modules.engagement.public import notify_in_app, notify_with_push
from deutschai.platform.config import Settings
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.billing.jobs")
STORE = (Provider.GOOGLE_PLAY, Provider.APP_STORE)
OK_OUTCOMES = ("applied", "duplicate", "already_applied", "ignored", "not_live")


def reminder_days(period_months: int | None) -> int:
    """PRD SUB-FR-08: 7 days before annual renewals, 3 days before monthly ones."""
    return 7 if (period_months or 1) >= 12 else 3


@dataclass
class JobReport:
    reminders: int = 0
    expired: int = 0
    sandbox_renewals: int = 0
    checkouts_closed: int = 0
    attention: int = 0


async def renewal_reminders(session: AsyncSession, settings: Settings, now: datetime) -> int:
    plans = {p.code: p for p in await load_plans(session)}
    subs = await session.scalars(
        select(Subscription).where(
            Subscription.status == SubscriptionStatus.ACTIVE,
            Subscription.auto_renews,
            Subscription.current_period_end > now,
            Subscription.current_period_end <= now + timedelta(days=7),
        )
    )
    sent = 0
    for sub in subs:
        plan = plans.get(sub.plan_code)
        if plan is None or sub.reminded_for == sub.current_period_end:
            continue
        if sub.current_period_end - now > timedelta(days=reminder_days(plan.period_months)):
            continue
        where = (
            "Manage it in Google Play."
            if sub.provider in STORE
            else "To stop it, open Plan and tap Cancel renewal."
        )
        await notify_with_push(
            session,
            settings,
            sub.user_id,
            title=f"{plan.name} renews on {day(sub.current_period_end)}",
            body=f"{rupees(plan.price_minor)} (GST included) will be charged. {where}",
            kind="billing_renewal_reminder",
            url=BILLING_URL,
        )
        sub.reminded_for = sub.current_period_end
        sent += 1
    return sent


async def expire_due(session: AsyncSession, now: datetime) -> int:
    """Ends plans that were cancelled or never renew once their period is over, and failed
    renewals once the grace period is over."""
    subs = await session.scalars(
        select(Subscription).where(
            (
                (Subscription.status == SubscriptionStatus.ACTIVE)
                & ~Subscription.auto_renews
                & (Subscription.current_period_end <= now)
            )
            | (
                (Subscription.status == SubscriptionStatus.PAST_DUE)
                & (Subscription.grace_until <= now)
            )
        )
    )
    count = 0
    for sub in subs:
        expire(sub, now)
        await notify_in_app(
            session,
            sub.user_id,
            title="Your plan has ended",
            body="You're on the free plan now. Your progress is kept.",
            kind="billing_expired",
            url="/plans",
        )
        count += 1
    return count


async def sandbox_renewals(session: AsyncSession, settings: Settings, now: datetime) -> int:
    """The sandbox charges due renewals successfully, as a gateway would."""
    if settings.billing_web_provider != "sandbox":
        return 0
    due = list(
        await session.scalars(
            select(Subscription.id).where(
                Subscription.provider == Provider.SANDBOX,
                Subscription.status == SubscriptionStatus.ACTIVE,
                Subscription.auto_renews,
                Subscription.current_period_end <= now,
            )
        )
    )
    service = BillingService(session, settings, now=now)
    for sub_id in due:
        await service.sandbox_renew(sub_id, "paid")
    return len(due)


async def close_stale_checkouts(session: AsyncSession, now: datetime) -> int:
    rows = await session.scalars(
        select(Checkout).where(
            Checkout.status == CheckoutStatus.OPEN, Checkout.created_at < now - timedelta(days=1)
        )
    )
    count = 0
    for row in rows:
        row.status = CheckoutStatus.EXPIRED
        count += 1
    return count


async def reconcile(session: AsyncSession, now: datetime) -> int:
    """Flags provider events from the last day that could not be applied cleanly (amount
    mismatch, unknown checkout or plan) for finance (SUB-NFR-03). Comparing against the
    providers' own payment lists needs live credentials and is not built yet."""
    count = int(
        await session.scalar(
            select(func.count())
            .select_from(WebhookEvent)
            .where(
                WebhookEvent.received_at >= now - timedelta(days=1),
                WebhookEvent.outcome.not_in(OK_OUTCOMES),
            )
        )
        or 0
    )
    if count:
        log.warning("billing.reconcile_attention", events=count)
    return count


async def run_all(
    session: AsyncSession, settings: Settings, now: datetime | None = None
) -> JobReport:
    now = now or datetime.now(UTC)
    report = JobReport()
    report.sandbox_renewals = await sandbox_renewals(session, settings, now)
    report.expired = await expire_due(session, now)
    report.reminders = await renewal_reminders(session, settings, now)
    report.checkouts_closed = await close_stale_checkouts(session, now)
    report.attention = await reconcile(session, now)
    await session.commit()
    return report
