import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from deutschai.modules.billing.models import PaymentStatus, Provider, SubscriptionStatus


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class SubscriptionOut(Read):
    id: uuid.UUID
    plan_code: str
    status: SubscriptionStatus
    provider: Provider
    auto_renews: bool
    current_period_start: datetime
    current_period_end: datetime
    cancelled_at: datetime | None
    created_at: datetime


class PaymentOut(Read):
    id: uuid.UUID
    subscription_id: uuid.UUID | None
    provider: Provider
    amount_minor: int
    currency: str
    status: PaymentStatus
    description: str | None
    paid_at: datetime | None
    created_at: datetime
