import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from deutschai.modules.identity.dependencies import AuthenticatedUser, CurrentUser, require
from deutschai.modules.identity.models import UserStatus
from deutschai.modules.identity.permissions import Permission, Role
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.modules.identity.schemas import (
    AdminUserOut,
    AdminUserRow,
    MeOut,
    ProfileIn,
    ProfileOut,
    StatusChangeIn,
)
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, must_exist, not_found
from deutschai.platform.pagination import Page, Pagination

router = APIRouter(prefix="/v1", tags=["identity"])
admin_router = APIRouter(prefix="/v1/admin/users", tags=["admin: users"])


@router.get("/me", response_model=MeOut, summary="The signed-in user, roles and profile")
async def get_me(user: CurrentUser, session: DbSession) -> MeOut:
    repo = IdentityRepository(session)
    row = must_exist(await repo.get_user(user.user_id), "user")
    profile = await repo.get_profile(user.user_id)
    return MeOut(
        user_id=row.id,
        status=row.status,
        roles=sorted(user.roles),
        permissions=sorted(user.permissions),
        profile=ProfileOut.model_validate(profile) if profile else None,
        created_at=row.created_at,
    )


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
