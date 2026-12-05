"""What learners and staff do with plans and payments (docs/BILLING.md)."""

import uuid
from collections.abc import Mapping
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.catalog import get_plan
from deutschai.modules.billing.entitlements import STORE_PROVIDERS, Entitlements
from deutschai.modules.billing.gateways.base import BillingEvent, EventType, WebGateway
from deutschai.modules.billing.gateways.razorpay import RazorpayGateway
from deutschai.modules.billing.gateways.revenuecat import RevenueCatWebhooks
from deutschai.modules.billing.gateways.sandbox import SandboxGateway
from deutschai.modules.billing.gst import STATES
from deutschai.modules.billing.lifecycle import LIVE, Lifecycle, day
from deutschai.modules.billing.models import (
    ChangeStatus,
    Checkout,
    CheckoutStatus,
    Grant,
    Payment,
    PaymentStatus,
    Plan,
    PlanKind,
    PriceChange,
    Provider,
    Refund,
    RefundStatus,
    Subscription,
)
from deutschai.modules.engagement.public import notify_in_app
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError, conflict, forbidden, not_found

OPEN_REFUNDS = (RefundStatus.REQUESTED, RefundStatus.PROCESSING)


def web_gateway(settings: Settings) -> WebGateway:
    if settings.billing_web_provider == "razorpay":
        return RazorpayGateway(settings)
    return SandboxGateway(settings)


def store_manage_url(settings: Settings, sub: Subscription) -> str | None:
    if sub.provider is Provider.GOOGLE_PLAY:
        return (
            "https://play.google.com/store/account/subscriptions"
            f"?package={settings.android_package_name}"
        )
    if sub.provider is Provider.APP_STORE:
        return "https://apps.apple.com/account/subscriptions"
    return None


class BillingService:
    def __init__(
        self,
        session: AsyncSession,
        settings: Settings,
        gateway: WebGateway | None = None,
        now: datetime | None = None,
    ) -> None:
        self.session = session
        self.settings = settings
        self.now = now or datetime.now(UTC)
        self._gateway = gateway

    @property
    def gateway(self) -> WebGateway:
        if self._gateway is None:
            self._gateway = web_gateway(self.settings)
        return self._gateway

    def lifecycle(self) -> Lifecycle:
        return Lifecycle(self.session, self.settings, self.now)

    def entitlements(self, user_id: uuid.UUID) -> Entitlements:
        return Entitlements(self.session, user_id, self.settings, self.now)

    # --- webhooks -----------------------------------------------------------------------

    async def webhook(self, source: str, body: bytes, headers: Mapping[str, str]) -> list[str]:
        """Verifies and applies a provider's notification, then commits."""
        events: list[BillingEvent]
        if source == "revenuecat":
            hooks = RevenueCatWebhooks(self.settings)
            hooks.verify(headers)
            events = hooks.parse(body)
        elif source == self.settings.billing_web_provider:
            self.gateway.verify(body, headers)
            events = self.gateway.parse(body, headers)
        else:
            raise not_found("Webhook")
        try:
            outcomes = await self.lifecycle().handle(events)
        except ValueError as exc:
            raise AppError(status=400, code="webhook_invalid", title="Unreadable webhook") from exc
        await self.session.commit()
        return outcomes

    # --- checkout -----------------------------------------------------------------------

    async def start_checkout(
        self, user_id: uuid.UUID, plan_code: str, buyer_state: str
    ) -> tuple[Checkout, dict[str, Any]]:
        plan = await get_plan(self.session, plan_code)
        if plan is None or not plan.active or plan.kind is PlanKind.FREE:
            raise not_found("Plan")
        if buyer_state not in STATES:
            raise AppError(status=422, code="state_invalid", title="Choose your state")
        if self.settings.is_production and not plan.price_approved:
            raise conflict(
                "plan_not_for_sale",
                "This plan isn't on sale yet",
                "Its price hasn't been approved.",
            )
        if plan.kind is not PlanKind.ADDON:
            live = await self.session.scalar(
                select(Subscription).where(
                    Subscription.user_id == user_id, Subscription.status.in_(LIVE)
                )
            )
            if live is not None:
                ends = day(live.current_period_end)
                raise conflict(
                    "plan_already_active",
                    "You already have a plan",
                    f"Your current plan runs until {ends}. You can choose another one after "
                    "it ends, or ask support to switch it.",
                )
        checkout = Checkout(
            user_id=user_id,
            plan_code=plan.code,
            provider=self.gateway.provider,
            amount_minor=plan.price_minor,
            currency=plan.currency,
            buyer_state=buyer_state,
            status=CheckoutStatus.OPEN,
        )
        self.session.add(checkout)
        await self.session.flush()
        started = await self.gateway.start(checkout, plan)
        checkout.provider_ref = started.provider_ref
        await self.session.commit()
        return checkout, started.client

    async def checkout(self, user_id: uuid.UUID, checkout_id: uuid.UUID) -> Checkout:
        row = await self.session.get(Checkout, checkout_id)
        if row is None or row.user_id != user_id:
            raise not_found("Checkout")
        return row

    async def complete_sandbox(
        self, user_id: uuid.UUID, checkout_id: uuid.UUID, outcome: Literal["paid", "failed"]
    ) -> Checkout:
        """The tester's choice on the sandbox page, sent back as a signed webhook."""
        gateway = self.gateway
        if not isinstance(gateway, SandboxGateway):
            raise not_found("Checkout")
        checkout = await self.checkout(user_id, checkout_id)
        if checkout.status is not CheckoutStatus.OPEN:
            raise conflict("checkout_closed", "This checkout is already finished")
        plan = await get_plan(self.session, checkout.plan_code)
        renews = plan is not None and plan.kind is PlanKind.SUBSCRIPTION
        body, headers = gateway.event(
            "payment.succeeded" if outcome == "paid" else "payment.failed",
            {
                "checkout_ref": checkout.provider_ref,
                "subscription_ref": checkout.provider_ref if renews else None,
                "payment_ref": f"sbx_pay_{uuid.uuid4().hex}",
                "amount_minor": checkout.amount_minor,
                "currency": checkout.currency,
            },
        )
        await self.webhook("sandbox", body, headers)
        await self.session.refresh(checkout)
        return checkout

    async def confirm_razorpay(
        self, user_id: uuid.UUID, checkout_id: uuid.UUID, payment_id: str, signature: str
    ) -> Checkout:
        """Razorpay Checkout's success callback: verified, then applied at once."""
        gateway = self.gateway
        if not isinstance(gateway, RazorpayGateway):
            raise not_found("Checkout")
        checkout = await self.checkout(user_id, checkout_id)
        if checkout.status is CheckoutStatus.PAID:
            return checkout
        ref = checkout.provider_ref or ""
        gateway.confirm_signature(ref, payment_id, signature)
        payment = await gateway.fetch_payment(payment_id)
        if payment.get("status") not in ("captured", "authorized"):
            raise conflict("payment_not_captured", "The payment hasn't completed yet")
        event = BillingEvent(
            provider=Provider.RAZORPAY,
            event_id=f"confirm:{payment_id}",
            type=EventType.CHECKOUT_PAID,
            raw_type="checkout.confirmed",
            occurred_at=self.now,
            checkout_ref=ref,
            subscription_ref=ref if ref.startswith("sub_") else None,
            payment_ref=payment_id,
            amount_minor=payment.get("amount"),
            currency=payment.get("currency"),
            payload={"payment_id": payment_id},
        )
        await self.lifecycle().handle([event])
        await self.session.commit()
        await self.session.refresh(checkout)
        return checkout

    # --- cancel -------------------------------------------------------------------------

    async def live_subscription(self, user_id: uuid.UUID) -> Subscription | None:
        return await self.session.scalar(
            select(Subscription).where(
                Subscription.user_id == user_id, Subscription.status.in_(LIVE)
            )
        )

    async def cancel(self, user_id: uuid.UUID) -> Subscription:
        """Stops renewal; access continues to the end of the paid period (SUB-FR-09)."""
        sub = await self.live_subscription(user_id)
        if sub is None or not sub.auto_renews:
            raise conflict("nothing_to_cancel", "Nothing renews on your account")
        if sub.provider in STORE_PROVIDERS:
            raise AppError(
                status=409,
                code="manage_in_store",
                title="Cancel this plan in Google Play",
                detail="It was bought in Google Play, so it's cancelled there.",
                extra={"manage_url": store_manage_url(self.settings, sub)},
            )
        await self.gateway.cancel(sub)
        sub.auto_renews = False
        sub.cancelled_at = self.now
        await notify_in_app(
            self.session,
            user_id,
            title="Your plan won't renew",
            body=f"Nothing more will be charged. You keep access until "
            f"{day(sub.current_period_end)}.",
            kind="billing_cancelled",
            url="/account/billing",
        )
        await self.session.commit()
        await self.session.refresh(sub)
        return sub

    async def stop_renewal_for_deletion(self, user_id: uuid.UUID) -> None:
        """Before an account is deleted: nothing may be charged afterwards. A web plan's renewal
        is cancelled at the provider; a store plan can only be cancelled in the store, so the
        deletion waits for the learner to do that (409 ``manage_in_store``)."""
        sub = await self.live_subscription(user_id)
        if sub is None or not sub.auto_renews:
            return
        if sub.provider in STORE_PROVIDERS:
            raise AppError(
                status=409,
                code="manage_in_store",
                title="Cancel your plan in Google Play first",
                detail="It renews through Google Play, which we can't stop for you. Cancel it "
                "there, then delete your account.",
                extra={"manage_url": store_manage_url(self.settings, sub)},
            )
        await self.gateway.cancel(sub)

    # --- refunds ------------------------------------------------------------------------

    async def _first_purchase(self, payment: Payment) -> bool:
        if payment.subscription_id is None:
            return True
        earlier = await self.session.scalar(
            select(func.count())
            .select_from(Payment)
            .where(
                Payment.subscription_id == payment.subscription_id,
                Payment.created_at < payment.created_at,
            )
        )
        return not earlier

    async def refund_window_open(self, payment: Payment, plan: Plan | None) -> bool:
        """PRD SUB-FR-10: a full refund within the plan's refund days of a first purchase."""
        if plan is None or plan.refund_days <= 0 or payment.paid_at is None:
            return False
        if self.now > payment.paid_at + timedelta(days=plan.refund_days):
            return False
        return await self._first_purchase(payment)

    async def request_refund(
        self, user_id: uuid.UUID, payment_id: uuid.UUID, reason: str
    ) -> Refund:
        payment = await self.session.get(Payment, payment_id)
        if payment is None or payment.user_id != user_id:
            raise not_found("Payment")
        if payment.provider in STORE_PROVIDERS:
            raise AppError(
                status=409,
                code="refund_in_store",
                title="Ask Google Play for this refund",
                detail="Purchases made in Google Play are refunded by Google: open the Play "
                "Store, then Payments and subscriptions, then Budget and history.",
            )
        self._refundable(payment)
        await self._no_open_refund(payment)
        plan = await get_plan(self.session, payment.plan_code or "")
        automatic = await self.refund_window_open(payment, plan)
        refund = Refund(
            payment_id=payment.id,
            user_id=user_id,
            amount_minor=payment.amount_minor,
            reason=reason,
            requested_by=user_id,
            status=RefundStatus.PROCESSING if automatic else RefundStatus.REQUESTED,
        )
        self.session.add(refund)
        await self.session.flush()
        if automatic:
            await self._pay_back(payment, refund)
        else:
            await notify_in_app(
                self.session,
                user_id,
                title="Refund request received",
                body="Support will look at it and reply here in the app.",
                kind="billing_refund_requested",
                url="/account/billing",
            )
        await self.session.commit()
        await self.session.refresh(refund)
        return refund

    def _refundable(self, payment: Payment) -> None:
        if payment.status is not PaymentStatus.SUCCEEDED or payment.refunded_minor > 0:
            raise conflict("not_refundable", "This payment can't be refunded")

    async def _no_open_refund(self, payment: Payment) -> None:
        open_one = await self.session.scalar(
            select(Refund).where(Refund.payment_id == payment.id, Refund.status.in_(OPEN_REFUNDS))
        )
        if open_one is not None:
            raise conflict("refund_open", "A refund for this payment is already in progress")

    async def _pay_back(self, payment: Payment, refund: Refund) -> None:
        """Sends the refund to the provider. A full refund of a renewing plan stops renewal
        first, so nothing more is charged."""
        if payment.provider in STORE_PROVIDERS:
            raise conflict("refund_in_store", "Store purchases are refunded in the store")
        if refund.amount_minor >= payment.amount_minor and payment.subscription_id:
            sub = await self.session.get(Subscription, payment.subscription_id)
            if sub is not None and sub.auto_renews and sub.status in LIVE:
                await self.gateway.cancel(sub)
        result = await self.gateway.refund(payment, refund.amount_minor)
        refund.provider_refund_id = result.provider_refund_id
        refund.status = RefundStatus.PROCESSING
        if result.processed:
            await self.lifecycle().complete_refund(payment, refund)

    async def decide_refund(
        self, staff_id: uuid.UUID, refund_id: uuid.UUID, approve: bool, note: str
    ) -> Refund:
        refund = await self.session.get(Refund, refund_id, with_for_update=True)
        if refund is None:
            raise not_found("Refund request")
        if refund.status is not RefundStatus.REQUESTED:
            raise conflict("refund_decided", "This request was already decided")
        payment = await self.session.get(Payment, refund.payment_id, with_for_update=True)
        if payment is None:
            raise not_found("Payment")
        refund.decided_by = staff_id
        refund.note = note
        if approve:
            self._refundable(payment)
            await self._pay_back(payment, refund)
        else:
            refund.status = RefundStatus.REJECTED
            await notify_in_app(
                self.session,
                refund.user_id,
                title="About your refund request",
                body=note,
                kind="billing_refund_rejected",
                url="/account/billing",
            )
        await self.session.commit()
        await self.session.refresh(refund)
        return refund

    async def staff_refund(
        self,
        staff_id: uuid.UUID,
        user_id: uuid.UUID,
        payment_id: uuid.UUID,
        amount_minor: int | None,
        reason: str,
    ) -> Refund:
        payment = await self.session.get(Payment, payment_id, with_for_update=True)
        if payment is None or payment.user_id != user_id:
            raise not_found("Payment")
        self._refundable(payment)
        await self._no_open_refund(payment)
        amount = amount_minor or payment.amount_minor
        if not 0 < amount <= payment.amount_minor:
            raise AppError(status=422, code="amount_invalid", title="Refund amount is invalid")
        refund = Refund(
            payment_id=payment.id,
            user_id=user_id,
            amount_minor=amount,
            reason=reason,
            requested_by=staff_id,
            decided_by=staff_id,
            status=RefundStatus.PROCESSING,
        )
        self.session.add(refund)
        await self.session.flush()
        await self._pay_back(payment, refund)
        await self.session.commit()
        await self.session.refresh(refund)
        return refund

    # --- grants -------------------------------------------------------------------------

    async def grant(
        self, staff_id: uuid.UUID, user_id: uuid.UUID, plan_code: str, days: int, reason: str
    ) -> Grant:
        plan = await get_plan(self.session, plan_code)
        if plan is None or plan.kind not in (PlanKind.SUBSCRIPTION, PlanKind.PASS):
            raise not_found("Plan")
        row = Grant(
            user_id=user_id,
            plan_code=plan.code,
            starts_at=self.now,
            ends_at=self.now + timedelta(days=days),
            reason=reason,
            granted_by=staff_id,
        )
        self.session.add(row)
        await notify_in_app(
            self.session,
            user_id,
            title=f"You have {plan.name}",
            body=f"Given by DeutschAI support until {day(row.ends_at)}. Nothing is charged.",
            kind="billing_grant",
            url="/account/billing",
        )
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def revoke_grant(self, user_id: uuid.UUID, grant_id: uuid.UUID) -> Grant:
        row = await self.session.get(Grant, grant_id)
        if row is None or row.user_id != user_id:
            raise not_found("Grant")
        if row.revoked_at is None:
            row.revoked_at = self.now
        await self.session.commit()
        await self.session.refresh(row)
        return row

    # --- catalogue ----------------------------------------------------------------------

    async def plan(self, code: str) -> Plan:
        plan = await get_plan(self.session, code)
        if plan is None:
            raise not_found("Plan")
        return plan

    async def update_plan(self, code: str, changes: dict[str, Any]) -> Plan:
        plan = await self.plan(code)
        for key, value in changes.items():
            setattr(plan, key, value)
        await self.session.commit()
        await self.session.refresh(plan)
        return plan

    async def propose_price(
        self, staff_id: uuid.UUID, code: str, price_minor: int, reason: str
    ) -> PriceChange:
        plan = await self.plan(code)
        if plan.kind is PlanKind.FREE:
            raise conflict("free_plan", "The free plan has no price")
        pending = await self.session.scalar(
            select(PriceChange).where(
                PriceChange.plan_id == plan.id, PriceChange.status == ChangeStatus.PENDING
            )
        )
        if pending is not None:
            raise conflict(
                "price_change_pending",
                "A price change for this plan is waiting for approval",
                "Approve or reject it first.",
            )
        row = PriceChange(
            plan_id=plan.id, price_minor=price_minor, reason=reason, requested_by=staff_id
        )
        self.session.add(row)
        await self.session.commit()
        await self.session.refresh(row)
        return row

    async def decide_price(
        self, staff_id: uuid.UUID, change_id: uuid.UUID, approve: bool
    ) -> PriceChange:
        row = await self.session.get(PriceChange, change_id, with_for_update=True)
        if row is None:
            raise not_found("Price change")
        if row.status is not ChangeStatus.PENDING:
            raise conflict("price_change_decided", "This price change was already decided")
        if approve and row.requested_by == staff_id:
            raise forbidden("A price change needs a second person to approve it.")
        row.status = ChangeStatus.APPROVED if approve else ChangeStatus.REJECTED
        row.decided_by = staff_id
        row.decided_at = self.now
        if approve:
            plan = await self.session.get(Plan, row.plan_id)
            if plan is not None:
                plan.price_minor = row.price_minor
                plan.price_approved = True
        await self.session.commit()
        await self.session.refresh(row)
        return row

    # --- sandbox ------------------------------------------------------------------------

    async def sandbox_renew(
        self, subscription_id: uuid.UUID, outcome: Literal["paid", "failed"]
    ) -> Subscription:
        """Staff (and the billing jobs) play the gateway's next charge, to test renewals,
        dunning and reminders without waiting a month."""
        gateway = self.gateway
        if not isinstance(gateway, SandboxGateway):
            raise not_found("Subscription")
        sub = await self.session.get(Subscription, subscription_id)
        if sub is None or sub.provider is not Provider.SANDBOX or sub.status not in LIVE:
            raise not_found("Subscription")
        if not sub.auto_renews:
            raise conflict("not_renewing", "This subscription was cancelled and won't renew")
        plan = await get_plan(self.session, sub.plan_code)
        body, headers = gateway.event(
            "subscription.renewed" if outcome == "paid" else "subscription.renewal_failed",
            {
                "subscription_ref": sub.provider_subscription_id,
                "payment_ref": f"sbx_pay_{uuid.uuid4().hex}",
                "amount_minor": plan.price_minor if plan else None,
                "currency": "INR",
            },
        )
        await self.webhook("sandbox", body, headers)
        await self.session.refresh(sub)
        return sub
