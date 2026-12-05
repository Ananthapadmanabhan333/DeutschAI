"""Authentication and authorisation dependencies used by every module's routes."""

import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from deutschai.modules.identity.invites import InviteService
from deutschai.modules.identity.models import UserStatus
from deutschai.modules.identity.permissions import Permission, Role, permissions_for
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.platform.auth import CurrentPrincipal
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError
from deutschai.platform.runtime import EffectiveSettings


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: uuid.UUID
    roles: frozenset[Role]
    permissions: frozenset[Permission]
    # Authenticator assurance level from the token: "aal2" after a second factor (MFA).
    aal: str | None = None

    def has(self, permission: Permission) -> bool:
        return permission in self.permissions


async def get_signed_in_user(principal: CurrentPrincipal, session: DbSession) -> AuthenticatedUser:
    """Verified token → local user row (created on first request) → roles from the database.
    Not gated by the closed beta: for the few routes an uninvited learner still needs."""
    repo = IdentityRepository(session)
    user, wrote = await repo.ensure_user(principal.user_id)
    roles = frozenset(await repo.roles_of(user.id))
    if wrote:
        await session.commit()
    if user.status is not UserStatus.ACTIVE:
        raise AppError(
            status=403,
            code="account_suspended",
            title="This account is suspended",
            detail="Contact support if you think this is a mistake.",
        )
    return AuthenticatedUser(
        user_id=user.id, roles=roles, permissions=permissions_for(roles), aal=principal.aal
    )


SignedInUser = Annotated[AuthenticatedUser, Depends(get_signed_in_user)]


async def get_current_user(
    user: SignedInUser, session: DbSession, settings: EffectiveSettings
) -> AuthenticatedUser:
    """The signed-in user, who must also be let in: during the closed beta (setting
    ``beta_invite_required``) learners need a redeemed invite; staff never do."""
    if (
        settings.beta_invite_required
        and not user.roles
        and not await InviteService(session).has_access(user.user_id)
    ):
        raise AppError(
            status=403,
            code="invite_required",
            title="Enter your invite code",
            detail="DeutschAI is in a closed beta. Enter the code from your invitation.",
        )
    return user


CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]


def require(
    *needed: Permission,
) -> Callable[[Request, AuthenticatedUser], Awaitable[AuthenticatedUser]]:
    """Dependency factory: the caller must hold every listed permission. Every permission is a
    staff permission, so the session must also have passed a second factor (MFA) unless
    ``staff_mfa_required`` is off (local development and tests only; PRD CMS-NFR-02)."""

    async def checker(request: Request, user: CurrentUser) -> AuthenticatedUser:
        missing = [p for p in needed if p not in user.permissions]
        if missing:
            raise AppError(
                status=403,
                code="forbidden",
                title="You are not allowed to do this",
                detail=f"Missing permission: {', '.join(missing)}",
            )
        if request.app.state.settings.staff_mfa_required and user.aal != "aal2":
            raise AppError(
                status=403,
                code="mfa_required",
                title="Confirm it's you with your authenticator app",
                detail="Staff tools need a sign-in verified with a second factor.",
            )
        request.state.staff_user = user  # for the audit log
        return user

    return checker
