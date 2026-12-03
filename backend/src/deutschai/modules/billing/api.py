import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from deutschai.modules.billing.repository import BillingRepository
from deutschai.modules.billing.schemas import PaymentOut, SubscriptionOut
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.platform.db import DbSession
from deutschai.platform.pagination import Page, Pagination

router = APIRouter(prefix="/v1/billing", tags=["billing"])
admin_router = APIRouter(prefix="/v1/admin/users", tags=["admin: billing"])
BillingReader = Annotated[AuthenticatedUser, Depends(require(Permission.BILLING_READ))]


async def _subscriptions(repo: BillingRepository, page: Pagination) -> Page[SubscriptionOut]:
    rows, cursor = await repo.list_subscriptions(page)
    return Page(items=[SubscriptionOut.model_validate(r) for r in rows], next_cursor=cursor)


async def _payments(repo: BillingRepository, page: Pagination) -> Page[PaymentOut]:
    rows, cursor = await repo.list_payments(page)
    return Page(items=[PaymentOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/subscriptions", response_model=Page[SubscriptionOut], summary="Your subscriptions")
async def my_subscriptions(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[SubscriptionOut]:
    return await _subscriptions(BillingRepository(session, user.user_id), page)


@router.get("/payments", response_model=Page[PaymentOut], summary="Your payments")
async def my_payments(user: CurrentUser, session: DbSession, page: Pagination) -> Page[PaymentOut]:
    return await _payments(BillingRepository(session, user.user_id), page)


@admin_router.get("/{user_id}/subscriptions", response_model=Page[SubscriptionOut])
async def user_subscriptions(
    user_id: uuid.UUID, _: BillingReader, session: DbSession, page: Pagination
) -> Page[SubscriptionOut]:
    return await _subscriptions(BillingRepository(session, user_id), page)


@admin_router.get("/{user_id}/payments", response_model=Page[PaymentOut])
async def user_payments(
    user_id: uuid.UUID, _: BillingReader, session: DbSession, page: Pagination
) -> Page[PaymentOut]:
    return await _payments(BillingRepository(session, user_id), page)
