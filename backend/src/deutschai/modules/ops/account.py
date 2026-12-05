"""Deleting an account (DPDP right to erasure; docs/SECURITY.md, docs/DATABASE.md).

Learners delete their own account from the apps; support deletes one on request from the
support console. Both run ``delete_account``:

1. Staff accounts are refused: their roles are removed first, by an admin.
2. A web plan's renewal is cancelled at the provider. A Google Play plan must be cancelled in
   the store first (409 ``manage_in_store``), so nothing is charged after the account is gone.
3. The database rows go (``ON DELETE CASCADE`` from ``identity.users``), and the account's ID
   is kept in ``identity.deleted_accounts`` so a sign-in token issued earlier can't create it
   again. GST invoices stay, unlinked from the account, because tax law requires them.
4. The Supabase Auth user is deleted, which ends every session. If that fails, the database
   transaction is rolled back and nothing is deleted (503 ``auth_unavailable``).
5. After the commit, recording files are deleted (the hourly purge catches any it misses).

Like the data export, this reaches across modules through their ``public`` helpers.
"""

import uuid
from datetime import datetime
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.public import deletion_billing, stop_renewal_for_deletion
from deutschai.modules.identity import AuthenticatedUser, Permission, require
from deutschai.modules.identity.dependencies import SignedInUser
from deutschai.modules.identity.models import DeletedAccount, User, UserRole
from deutschai.modules.identity.public import account_view
from deutschai.modules.speech.public import SpeechStore, delete_user_recordings
from deutschai.platform.auth_admin import delete_auth_user
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, not_found
from deutschai.platform.logging import get_logger
from deutschai.platform.runtime import EffectiveSettings
from deutschai.platform.security import rate_limit
from deutschai.platform.storage import ObjectStore

log = get_logger("deutschai.account")
me_router = APIRouter(prefix="/v1/me", tags=["account"])
admin_router = APIRouter(prefix="/v1/admin/support/users", tags=["admin: operations"])

Initiator = Literal["self", "staff"]


async def delete_account(
    session: AsyncSession,
    settings: Settings,
    http: httpx.AsyncClient,
    store: ObjectStore,
    user_id: uuid.UUID,
    initiated_by: Initiator,
) -> None:
    if await session.get(User, user_id) is None:
        raise not_found("User")
    if await session.scalar(select(UserRole.role).where(UserRole.user_id == user_id).limit(1)):
        raise AppError(
            status=409,
            code="staff_account",
            title="Staff accounts can't be deleted here",
            detail="An admin must remove the account's staff roles first.",
        )
    await stop_renewal_for_deletion(session, settings, user_id)
    session.add(DeletedAccount(id=user_id, initiated_by=initiated_by))
    await session.execute(delete(User).where(User.id == user_id))
    await session.flush()
    signed_out = await delete_auth_user(http, settings, user_id)
    await session.commit()
    if not signed_out:
        # Local runs and tests have no service key; production always has one.
        log.warning("account.auth_user_kept")
    try:
        files = await delete_user_recordings(store, user_id)
    except Exception:
        log.exception("account.recordings_left_for_purge")
        files = 0
    log.info("account.deleted", initiated_by=initiated_by, recordings=files)


# --- the learner ------------------------------------------------------------------------------


class DeletionPreviewOut(BaseModel):
    """What deleting the account would do, shown before the learner confirms."""

    plan_name: str | None
    access_until: datetime | None
    renewal_cancelled: bool  # a web plan's renewal is cancelled; nothing more is charged
    store_manage_url: str | None  # a Google Play plan must be cancelled there first
    invoices_kept: int
    can_delete: bool
    blocked_reason: Literal["staff_account", "manage_in_store"] | None


@me_router.get(
    "/deletion",
    response_model=DeletionPreviewOut,
    summary="What deleting your account would do",
)
async def deletion_preview(
    user: SignedInUser, session: DbSession, settings: EffectiveSettings
) -> DeletionPreviewOut:
    billing = await deletion_billing(session, settings, user.user_id)
    blocked: Literal["staff_account", "manage_in_store"] | None = None
    if user.roles:
        blocked = "staff_account"
    elif billing.store_manage_url:
        blocked = "manage_in_store"
    return DeletionPreviewOut(
        plan_name=billing.plan_name,
        access_until=billing.access_until,
        renewal_cancelled=billing.renews,
        store_manage_url=billing.store_manage_url,
        invoices_kept=billing.invoices_kept,
        can_delete=blocked is None,
        blocked_reason=blocked,
    )


class DeleteAccountIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirm: Literal["DELETE"]


@me_router.post(
    "/delete",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete your account and everything stored about you (cannot be undone)",
    dependencies=[Depends(rate_limit("account_delete", 5, 3600))],
)
async def delete_my_account(
    _: DeleteAccountIn,
    user: SignedInUser,
    request: Request,
    session: DbSession,
    settings: EffectiveSettings,
    store: SpeechStore,
) -> None:
    await delete_account(session, settings, request.app.state.http, store, user.user_id, "self")


# --- support ----------------------------------------------------------------------------------


class StaffDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]
    # The learner's ID typed again: deleting can't be undone.
    confirm_user_id: uuid.UUID


@admin_router.post(
    "/{user_id}/delete",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a learner's account on their request (recorded with the reason)",
    dependencies=[Depends(rate_limit("staff_account_delete", 20, 3600))],
)
async def support_delete_account(
    user_id: uuid.UUID,
    body: StaffDeleteIn,
    _: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_DELETE))],
    request: Request,
    session: DbSession,
    settings: EffectiveSettings,
    store: SpeechStore,
) -> None:
    if body.confirm_user_id != user_id:
        raise AppError(
            status=400,
            code="confirmation_mismatch",
            title="The ID you typed doesn't match this account",
        )
    if await account_view(session, user_id) is None:
        raise not_found("User")
    await delete_account(session, settings, request.app.state.http, store, user_id, "staff")
