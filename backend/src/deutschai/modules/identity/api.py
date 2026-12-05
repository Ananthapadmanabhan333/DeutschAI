import uuid
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from deutschai.modules.identity.dependencies import (
    AuthenticatedUser,
    CurrentUser,
    SignedInUser,
    require,
)
from deutschai.modules.identity.invites import InviteService, invite_status
from deutschai.modules.identity.models import Invite, UserStatus
from deutschai.modules.identity.permissions import Permission, Role
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.modules.identity.schemas import (
    AdminUserOut,
    AdminUserRow,
    InviteCreatedOut,
    InviteIn,
    InviteOut,
    InviteRedeemIn,
    InviteRedeemOut,
    MeOut,
    ProfileIn,
    ProfileOut,
    StatusChangeIn,
)
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, must_exist, not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.runtime import EffectiveSettings
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1", tags=["identity"])
admin_router = APIRouter(prefix="/v1/admin/users", tags=["admin: users"])
invites_router = APIRouter(prefix="/v1/admin/invites", tags=["admin: beta"])
BetaManager = Annotated[AuthenticatedUser, Depends(require(Permission.BETA_MANAGE))]


@router.get("/me", response_model=MeOut, summary="The signed-in user, roles and profile")
async def get_me(user: SignedInUser, session: DbSession, settings: EffectiveSettings) -> MeOut:
    repo = IdentityRepository(session)
    row = must_exist(await repo.get_user(user.user_id), "user")
    profile = await repo.get_profile(user.user_id)
    gated = (
        settings.beta_invite_required
        and not user.roles
        and not await InviteService(session).has_access(user.user_id)
    )
    return MeOut(
        user_id=row.id,
        status=row.status,
        roles=sorted(user.roles),
        permissions=sorted(user.permissions),
        profile=ProfileOut.model_validate(profile) if profile else None,
        created_at=row.created_at,
        access="invite_required" if gated else "full",
    )


@router.post(
    "/me/invite",
    response_model=InviteRedeemOut,
    summary="Enter a closed-beta invite code",
    dependencies=[Depends(rate_limit("invite_redeem", 10, 3600))],
)
async def redeem_invite(
    body: InviteRedeemIn, user: SignedInUser, session: DbSession
) -> InviteRedeemOut:
    await InviteService(session).redeem(user.user_id, body.code)
    return InviteRedeemOut(access="full")


def _invite_out(invite: Invite) -> InviteOut:
    return InviteOut(
        id=invite.id,
        hint=invite.hint,
        label=invite.label,
        cohort=invite.cohort,
        max_uses=invite.max_uses,
        uses=invite.uses,
        expires_at=invite.expires_at,
        revoked_at=invite.revoked_at,
        status=invite_status(invite, datetime.now(UTC)),  # type: ignore[arg-type]
        created_at=invite.created_at,
    )


@invites_router.get("", response_model=list[InviteOut], summary="Closed-beta invite codes")
async def list_invites(_: BetaManager, session: DbSession) -> list[InviteOut]:
    return [_invite_out(i) for i in await InviteService(session).list()]


@invites_router.post(
    "",
    response_model=InviteCreatedOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create an invite code (the code is shown only in this response)",
)
async def create_invite(body: InviteIn, actor: BetaManager, session: DbSession) -> InviteCreatedOut:
    invite, code = await InviteService(session).create(
        label=body.label,
        cohort=body.cohort,
        max_uses=body.max_uses,
        expires_at=body.expires_at,
        created_by=actor.user_id,
    )
    return InviteCreatedOut(**_invite_out(invite).model_dump(), code=code)


@invites_router.post(
    "/{invite_id}/revoke", response_model=InviteOut, summary="Stop a code from letting anyone in"
)
async def revoke_invite(invite_id: uuid.UUID, _: BetaManager, session: DbSession) -> InviteOut:
    return _invite_out(await InviteService(session).revoke(invite_id))


@router.get("/me/profile", response_model=ProfileOut)
async def get_profile(user: CurrentUser, session: DbSession) -> ProfileOut:
    profile = await IdentityRepository(session).get_profile(user.user_id)
    if profile is None:
        raise not_found("Profile")
    return ProfileOut.model_validate(profile)


@router.put("/me/profile", response_model=ProfileOut, summary="Create or replace your profile")
async def put_profile(payload: ProfileIn, user: CurrentUser, session: DbSession) -> ProfileOut:
    if (
        payload.current_level
        and payload.target_level
        and payload.target_level < payload.current_level
    ):
        raise AppError(
            status=400,
            code="validation_failed",
            title="The target level cannot be below the current level",
        )
    profile = await IdentityRepository(session).upsert_profile(user.user_id, payload.model_dump())
    await session.commit()
    return ProfileOut.model_validate(profile)


UserId = Annotated[uuid.UUID, Path(description="User ID (Supabase Auth user ID)")]
ReasonQuery = Annotated[
    str,
    Query(min_length=3, max_length=500, description="Why: recorded in the audit log"),
]


async def _admin_view(repo: IdentityRepository, user_id: uuid.UUID) -> AdminUserOut:
    row = await repo.get_user(user_id)
    if row is None:
        raise not_found("User")
    profile = await repo.get_profile(user_id)
    return AdminUserOut(
        user_id=row.id,
        status=row.status,
        roles=await repo.roles_of(user_id),
        profile=ProfileOut.model_validate(profile) if profile else None,
        created_at=row.created_at,
        last_seen_at=row.last_seen_at,
    )


@admin_router.get(
    "", response_model=Page[AdminUserRow], summary="Find users by ID or display name, or by role"
)
async def admin_find_users(
    session: DbSession,
    page: Pagination,
    _: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_READ))],
    q: Annotated[str | None, Query(max_length=100, description="User ID or part of a name")] = None,
    role: Role | None = None,
) -> Page[AdminUserRow]:
    rows, cursor = await IdentityRepository(session).find_users(q, role, page)
    return Page(
        items=[
            AdminUserRow(
                user_id=user.id,
                display_name=name,
                status=user.status,
                roles=roles,
                created_at=user.created_at,
                last_seen_at=user.last_seen_at,
            )
            for user, name, roles in rows
        ],
        next_cursor=cursor,
    )


@admin_router.get("/{user_id}", response_model=AdminUserOut)
async def admin_get_user(
    user_id: UserId,
    session: DbSession,
    _: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_READ))],
) -> AdminUserOut:
    return await _admin_view(IdentityRepository(session), user_id)


@admin_router.put("/{user_id}/roles/{role}", response_model=AdminUserOut)
async def admin_grant_role(
    user_id: UserId,
    role: Role,
    reason: ReasonQuery,
    session: DbSession,
    actor: Annotated[AuthenticatedUser, Depends(require(Permission.ROLES_MANAGE))],
) -> AdminUserOut:
    repo = IdentityRepository(session)
    if await repo.get_user(user_id) is None:
        raise not_found("User")
    await repo.grant_role(user_id, role, granted_by=actor.user_id)
    await session.commit()
    return await _admin_view(repo, user_id)


@admin_router.delete("/{user_id}/roles/{role}", status_code=status.HTTP_204_NO_CONTENT)
async def admin_revoke_role(
    user_id: UserId,
    role: Role,
    reason: ReasonQuery,
    session: DbSession,
    actor: Annotated[AuthenticatedUser, Depends(require(Permission.ROLES_MANAGE))],
) -> None:
    if user_id == actor.user_id and role is Role.ADMIN:
        raise AppError(
            status=409,
            code="cannot_remove_own_admin",
            title="You cannot remove your own admin role",
        )
    if not await IdentityRepository(session).revoke_role(user_id, role):
        raise not_found("Role assignment")
    await session.commit()


@admin_router.patch("/{user_id}/status", response_model=AdminUserOut)
async def admin_set_status(
    user_id: UserId,
    payload: StatusChangeIn,
    session: DbSession,
    actor: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_MANAGE))],
) -> AdminUserOut:
    if user_id == actor.user_id and payload.status is not UserStatus.ACTIVE:
        raise AppError(
            status=409, code="cannot_suspend_self", title="You cannot suspend your own account"
        )
    repo = IdentityRepository(session)
    if await repo.get_user(user_id) is None:
        raise not_found("User")
    await repo.set_status(user_id, payload.status)
    await session.commit()
    return await _admin_view(repo, user_id)
