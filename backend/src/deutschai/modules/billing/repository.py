"""Subscriptions and payments, scoped to one user.

Rows are written by payment-provider webhooks, which are not built yet (PRD M13); the write
methods exist for that integration and for tests.
"""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.models import (
    Payment,
    PaymentStatus,
    Provider,
    Subscription,
    SubscriptionStatus,
)
from deutschai.platform.pagination import PageParams, keyset_page


class BillingRepository:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def create_subscription(
        self,
        *,
        plan_code: str,
        status: SubscriptionStatus,
        provider: Provider,
        auto_renews: bool,
        current_period_start: datetime,
        current_period_end: datetime,
        provider_subscription_id: str | None = None,
        cancelled_at: datetime | None = None,
    ) -> Subscription:
        row = Subscription(
            user_id=self.user_id,
            plan_code=plan_code,
            status=status,
            provider=provider,
            auto_renews=auto_renews,
            current_period_start=current_period_start,
            current_period_end=current_period_end,
            provider_subscription_id=provider_subscription_id,
            cancelled_at=cancelled_at,
        )
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def record_payment(
        self,
        *,
        provider: Provider,
        provider_payment_id: str,
        amount_minor: int,
        currency: str,
        status: PaymentStatus,
        subscription_id: uuid.UUID | None = None,
        description: str | None = None,
        paid_at: datetime | None = None,
    ) -> Payment:
        row = Payment(
            user_id=self.user_id,
            subscription_id=subscription_id,
            provider=provider,
            provider_payment_id=provider_payment_id,
            amount_minor=amount_minor,
            currency=currency,
            status=status,
            description=description,
            paid_at=paid_at,
        )
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def list_subscriptions(self, params: PageParams) -> tuple[list[Subscription], str | None]:
        stmt = select(Subscription).where(Subscription.user_id == self.user_id)
        return await keyset_page(
            self.session, stmt, [Subscription.created_at, Subscription.id], params
        )

    async def list_payments(self, params: PageParams) -> tuple[list[Payment], str | None]:
        stmt = select(Payment).where(Payment.user_id == self.user_id)
        return await keyset_page(self.session, stmt, [Payment.created_at, Payment.id], params)
