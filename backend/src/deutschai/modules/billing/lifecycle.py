"""Applies payment events to subscriptions, payments and credits (docs/BILLING.md).

Every provider's notifications arrive here as ``BillingEvent``s, so purchase, renewal, failed
renewal (dunning), cancellation, expiry and refund work the same on every channel. Each event
is applied once: ``billing.webhook_events`` keeps the provider's event IDs, and payments are
unique per provider payment ID.
"""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.catalog import get_plan, load_plans
from deutschai.modules.billing.gateways.base import BillingEvent, EventType
from deutschai.modules.billing.invoices import issue
from deutschai.modules.billing.models import (
    Checkout,
    CheckoutStatus,
    Credit,
    Payment,
    PaymentStatus,
    Plan,
    PlanKind,
    Provider,
    Refund,
    RefundStatus,
    Subscription,
    SubscriptionStatus,
    WebhookEvent,
)
from deutschai.modules.engagement.public import notify_in_app, notify_with_push
from deutschai.modules.identity.public import account_view
from deutschai.platform.config import Settings
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.billing.lifecycle")
WEB_PROVIDERS = (Provider.SANDBOX, Provider.RAZORPAY)
LIVE = (SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE)
CREDIT_VALID_DAYS = 365
BILLING_URL = "/account/billing"


def add_months(when: datetime, months: int) -> datetime:
    """The same day ``months`` later, or the month's last day when it is shorter."""
    month = when.month - 1 + months
    year = when.year + month // 12
    month = month % 12 + 1
    for day in (when.day, 30, 29, 28):
        try:
            return when.replace(year=year, month=month, day=day)
        except ValueError:
            continue
    raise AssertionError("unreachable")


def period_end(plan: Plan, start: datetime) -> datetime:
    if plan.kind is PlanKind.SUBSCRIPTION:
        return add_months(start, plan.period_months or 1)
    return start + timedelta(days=plan.access_days or 1)


def day(when: datetime) -> str:
    return when.strftime("%d %b %Y")


class Lifecycle:
    def __init__(
        self, session: AsyncSession, settings: Settings, now: datetime | None = None
    ) -> None:
        self.session = session
        self.settings = settings
        self.now = now or datetime.now(UTC)

    # --- entry point --------------------------------------------------------------------

    async def handle(self, events: list[BillingEvent]) -> list[str]:
        """Applies events not seen before and records them. The caller commits."""
        outcomes = []
        for event in events:
            seen = await self.session.get(WebhookEvent, (event.provider, event.event_id))
            if seen is not None:
                outcomes.append("duplicate")
                continue
            outcome = await self.apply(event)
            self.session.add(
                WebhookEvent(
                    provider=event.provider,
                    event_id=event.event_id,
                    type=event.raw_type[:80],
                    payload=dict(event.payload),
                    outcome=outcome,
                )
            )
            log.info(
                "billing.event",
                provider=event.provider.value,
                type=event.raw_type,
                outcome=outcome,
            )
            outcomes.append(outcome)
        await self.session.flush()
        return outcomes

    async def apply(self, e: BillingEvent) -> str:
        handlers = {
            EventType.CHECKOUT_PAID: self._checkout_paid,
            EventType.CHECKOUT_FAILED: self._checkout_failed,
            EventType.STORE_PURCHASE: self._store_purchase,
            EventType.RENEWED: self._renewed,
            EventType.RENEWAL_FAILED: self._renewal_failed,
            EventType.CANCELLED: self._cancelled,
            EventType.UNCANCELLED: self._uncancelled,
            EventType.EXPIRED: self._expired,
            EventType.REFUNDED: self._refunded,
            EventType.REFUND_FAILED: self._refund_failed,
        }
        handler = handlers.get(e.type)
        return await handler(e) if handler else "ignored"

    # --- lookups ------------------------------------------------------------------------

    async def _subscription(self, e: BillingEvent) -> Subscription | None:
        if not e.subscription_ref:
            return None
        return await self.session.scalar(
            select(Subscription)
            .where(
                Subscription.provider == e.provider,
                Subscription.provider_subscription_id == e.subscription_ref,
            )
            .with_for_update()
        )

    async def _payment(self, provider: Provider, ref: str | None) -> Payment | None:
        if not ref:
            return None
        return await self.session.scalar(
            select(Payment)
            .where(Payment.provider == provider, Payment.provider_payment_id == ref)
            .with_for_update()
        )

    async def _live(self, user_id: uuid.UUID) -> Subscription | None:
        return await self.session.scalar(
            select(Subscription).where(
                Subscription.user_id == user_id, Subscription.status.in_(LIVE)
            )
        )

    # --- money in -----------------------------------------------------------------------

    async def _record_payment(
        self,
        user_id: uuid.UUID,
        e: BillingEvent,
        plan: Plan,
        *,
        amount: int,
        currency: str,
        subscription: Subscription | None,
        fallback_ref: str,
    ) -> Payment:
        payment = Payment(
            user_id=user_id,
            subscription_id=subscription.id if subscription else None,
            provider=e.provider,
            provider_payment_id=e.payment_ref or fallback_ref,
            amount_minor=amount,
            currency=currency,
            status=PaymentStatus.SUCCEEDED,
            description=plan.name,
            plan_code=plan.code,
            paid_at=self.now,
        )
        self.session.add(payment)
        await self.session.flush()
        return payment

    async def _invoice(self, payment: Payment, plan: Plan, buyer_state: str | None) -> None:
        if payment.provider in WEB_PROVIDERS and buyer_state:
            await issue(
                self.session,
                self.settings,
                payment,
                buyer_state=buyer_state,
                description=plan.name,
                rate_bp=plan.gst_rate_bp,
            )

    async def _checkout_paid(self, e: BillingEvent) -> str:
        checkout = await self.session.scalar(
            select(Checkout)
            .where(Checkout.provider == e.provider, Checkout.provider_ref == e.checkout_ref)
            .with_for_update()
        )
        if checkout is None:
            return "unknown_checkout"
        if checkout.status is CheckoutStatus.PAID:
            return "already_applied"
        plan = await get_plan(self.session, checkout.plan_code)
        if plan is None:
            log.error("billing.checkout_plan_missing", plan=checkout.plan_code)
            return "unknown_plan"
        amount = e.amount_minor or checkout.amount_minor
        outcome = "applied"
        if amount != checkout.amount_minor:
            # The money was taken: give what was bought, and flag it for reconciliation.
            log.error(
                "billing.amount_mismatch",
                checkout=str(checkout.id),
                paid=amount,
                expected=checkout.amount_minor,
            )
            outcome = "applied_amount_mismatch"
        checkout.status = CheckoutStatus.PAID
        checkout.completed_at = self.now
        subscription = None
        if plan.kind in (PlanKind.SUBSCRIPTION, PlanKind.PASS):
            if await self._live(checkout.user_id) is not None:
                log.error("billing.paid_with_live_plan", checkout=str(checkout.id))
                outcome = "applied_needs_support"
            else:
                renews = plan.kind is PlanKind.SUBSCRIPTION
                subscription = Subscription(
                    user_id=checkout.user_id,
                    plan_code=plan.code,
                    status=SubscriptionStatus.ACTIVE,
                    provider=e.provider,
                    provider_subscription_id=(e.subscription_ref or checkout.provider_ref)
                    if renews
                    else None,
                    auto_renews=renews,
                    current_period_start=self.now,
                    current_period_end=e.period_end or period_end(plan, self.now),
                    buyer_state=checkout.buyer_state,
                )
                self.session.add(subscription)
                await self.session.flush()
        payment = await self._record_payment(
            checkout.user_id,
            e,
            plan,
            amount=amount,
            currency=e.currency or checkout.currency,
            subscription=subscription,
            fallback_ref=f"{checkout.provider_ref}:first",
        )
        for kind, count in plan.credits.items():
            self.session.add(
                Credit(
                    user_id=checkout.user_id,
                    kind=kind,
                    amount=int(count),
                    expires_at=self.now + timedelta(days=CREDIT_VALID_DAYS),
                    payment_id=payment.id,
                )
            )
        await self._invoice(payment, plan, checkout.buyer_state)
        body = (
            f"Active until {day(subscription.current_period_end)}."
            if subscription
            else "Added to your account."
        )
        if subscription and subscription.auto_renews:
            body = f"It renews on {day(subscription.current_period_end)}. Cancel any time."
        await notify_in_app(
            self.session,
            checkout.user_id,
            title=f"{plan.name}: thank you",
            body=body,
            kind="billing_purchase",
            url=BILLING_URL,
        )
        return outcome

    async def _checkout_failed(self, e: BillingEvent) -> str:
        checkout = await self.session.scalar(
            select(Checkout).where(
                Checkout.provider == e.provider, Checkout.provider_ref == e.checkout_ref
            )
        )
        if checkout is None:
            return "unknown_checkout"
        if checkout.status is CheckoutStatus.OPEN:
            checkout.status = CheckoutStatus.FAILED
            checkout.completed_at = self.now
        return "applied"

    async def _store_purchase(self, e: BillingEvent) -> str:
        try:
            user_id = uuid.UUID(str(e.user_ref))
        except ValueError:
            return "unknown_user"
        if await account_view(self.session, user_id) is None:
            return "unknown_user"
        plan = self._store_plan(await load_plans(self.session), e.product_id)
        if plan is None:
            log.error("billing.store_product_unknown", product=e.product_id)
            return "unknown_product"
        if await self._payment(e.provider, e.payment_ref) is not None:
            return "already_applied"
        subscription = await self._subscription(e)
        if subscription is None and await self._live(user_id) is not None:
            # Bought in the store while a plan from another channel is live: keep the money
            # record and let support sort it out (refund one of them).
            log.error("billing.store_purchase_with_live_plan", user=str(user_id))
            outcome = "applied_needs_support"
        else:
            outcome = "applied"
            if subscription is None:
                renews = plan.kind is PlanKind.SUBSCRIPTION
                subscription = Subscription(
                    user_id=user_id,
                    plan_code=plan.code,
                    status=SubscriptionStatus.ACTIVE,
                    provider=e.provider,
                    provider_subscription_id=e.subscription_ref,
                    auto_renews=renews,
                    current_period_start=self.now,
                    current_period_end=e.period_end or period_end(plan, self.now),
                )
                self.session.add(subscription)
                await self.session.flush()
        await self._record_payment(
            user_id,
            e,
            plan,
            amount=e.amount_minor or plan.price_minor or 1,
            currency=e.currency or plan.currency,
            subscription=subscription if outcome == "applied" else None,
            fallback_ref=e.event_id,
        )
        return outcome

    @staticmethod
    def _store_plan(plans: list[Plan], product_id: str | None) -> Plan | None:
        """Play subscription products arrive as "product:base-plan"."""
        if not product_id:
            return None
        base = product_id.split(":", 1)[0]
        for plan in plans:
            ids = set(plan.store_product_ids.values())
            if product_id in ids or base in ids:
                return plan
        return None

    async def _renewed(self, e: BillingEvent) -> str:
        sub = await self._subscription(e)
        if sub is None:
            return "unknown_subscription"
        if await self._payment(e.provider, e.payment_ref) is not None:
            return "already_applied"
        plan = await get_plan(self.session, sub.plan_code)
        if plan is None:
            return "unknown_plan"
        start = sub.current_period_end
        sub.current_period_start = start
        sub.current_period_end = e.period_end or period_end(plan, start)
        sub.status = SubscriptionStatus.ACTIVE
        sub.grace_until = None
        payment = await self._record_payment(
            sub.user_id,
            e,
            plan,
            amount=e.amount_minor or plan.price_minor,
            currency=e.currency or plan.currency,
            subscription=sub,
            fallback_ref=e.event_id,
        )
        await self._invoice(payment, plan, sub.buyer_state)
        await notify_in_app(
            self.session,
            sub.user_id,
            title=f"{plan.name} renewed",
            body=f"Payment received. Your plan now runs until {day(sub.current_period_end)}.",
            kind="billing_renewed",
            url=BILLING_URL,
        )
        return "applied"

    async def _renewal_failed(self, e: BillingEvent) -> str:
        sub = await self._subscription(e)
        if sub is None:
            return "unknown_subscription"
        if sub.status not in LIVE:
            return "not_live"
        grace = e.grace_until or max(sub.current_period_end, self.now) + timedelta(
            days=self.settings.billing_grace_days
        )
        first_failure = sub.status is SubscriptionStatus.ACTIVE
        sub.status = SubscriptionStatus.PAST_DUE
        sub.grace_until = grace
        if first_failure:
            store = sub.provider not in WEB_PROVIDERS
            where = "in Google Play" if store else "on the Plan page"
            await notify_with_push(
                self.session,
                self.settings,
                sub.user_id,
                title="Your payment didn't go through",
                body=f"You keep full access until {day(grace)}. Update your payment method "
                f"{where} to continue after that.",
                kind="billing_payment_failed",
                url=BILLING_URL,
            )
        return "applied"

    # --- changes without money ----------------------------------------------------------

    async def _cancelled(self, e: BillingEvent) -> str:
        sub = await self._subscription(e)
        if sub is None:
            return "unknown_subscription"
        if sub.auto_renews:
            sub.auto_renews = False
            sub.cancelled_at = sub.cancelled_at or self.now
        return "applied"

    async def _uncancelled(self, e: BillingEvent) -> str:
        sub = await self._subscription(e)
        if sub is None:
            return "unknown_subscription"
        if sub.status in LIVE:
            sub.auto_renews = True
            sub.cancelled_at = None
        return "applied"

    async def _expired(self, e: BillingEvent) -> str:
        sub = await self._subscription(e)
        if sub is None:
            return "unknown_subscription"
        if sub.status in LIVE:
            expire(sub, self.now)
        return "applied"

    # --- refunds ------------------------------------------------------------------------

    async def _refunded(self, e: BillingEvent) -> str:
        payment = await self._payment(e.provider, e.payment_ref)
        if payment is None:
            # Store refunds may name only the subscription: end its access.
            sub = await self._subscription(e)
            if sub is None:
                return "unknown_payment"
            end_access(sub, self.now)
            return "applied"
        refund = None
        if e.refund_ref:
            refund = await self.session.scalar(
                select(Refund).where(Refund.provider_refund_id == e.refund_ref)
            )
            if refund is not None and refund.status is RefundStatus.REFUNDED:
                return "already_applied"
        amount = min(e.amount_minor or payment.amount_minor, payment.amount_minor)
        if refund is None:
            refund = Refund(
                payment_id=payment.id,
                user_id=payment.user_id,
                amount_minor=amount,
                reason="Refunded at the payment provider",
                requested_by=None,
                status=RefundStatus.PROCESSING,
                provider_refund_id=e.refund_ref,
            )
            self.session.add(refund)
        await self.complete_refund(payment, refund)
        return "applied"

    async def complete_refund(self, payment: Payment, refund: Refund) -> None:
        """Marks the refund done and, when the whole payment is returned, ends what it bought."""
        refund.status = RefundStatus.REFUNDED
        payment.refunded_minor = min(
            payment.amount_minor, payment.refunded_minor + refund.amount_minor
        )
        if payment.refunded_minor < payment.amount_minor:
            return
        payment.status = PaymentStatus.REFUNDED
        if payment.subscription_id:
            sub = await self.session.get(Subscription, payment.subscription_id)
            if sub is not None:
                end_access(sub, self.now)
        credits = await self.session.scalars(
            select(Credit).where(Credit.payment_id == payment.id, Credit.revoked_at.is_(None))
        )
        for credit in credits:
            credit.revoked_at = self.now
        await notify_in_app(
            self.session,
            payment.user_id,
            title="Refund on its way",
            body=f"{payment.description or 'Your payment'}: the money goes back to how you "
            "paid. Banks usually take 5 to 7 working days.",
            kind="billing_refunded",
            url=BILLING_URL,
        )

    async def _refund_failed(self, e: BillingEvent) -> str:
        refund = await self.session.scalar(
            select(Refund).where(Refund.provider_refund_id == e.refund_ref)
        )
        if refund is None:
            return "unknown_refund"
        if refund.status is RefundStatus.PROCESSING:
            # Back to support, who can retry or pay it back another way.
            refund.status = RefundStatus.REQUESTED
            refund.note = "The provider couldn't process this refund."
        return "applied"


def expire(sub: Subscription, now: datetime) -> None:
    sub.status = SubscriptionStatus.EXPIRED
    sub.auto_renews = False
    sub.grace_until = None


def end_access(sub: Subscription, now: datetime) -> None:
    """A refunded plan ends now."""
    sub.status = SubscriptionStatus.CANCELLED
    sub.auto_renews = False
    sub.cancelled_at = sub.cancelled_at or now
    sub.grace_until = None
