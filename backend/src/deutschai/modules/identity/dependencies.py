"""Authentication and authorisation dependencies used by every module's routes."""

import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends

from deutschai.modules.identity.models import UserStatus
from deutschai.modules.identity.permissions import Permission, Role, permissions_for
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.platform.auth import CurrentPrincipal
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: uuid.UUID
    roles: frozenset[Role]
    permissions: frozenset[Permission]

    def has(self, permission: Permission) -> bool:
        return permission in self.permissions


async def get_current_user(principal: CurrentPrincipal, session: DbSession) -> AuthenticatedUser:
    """Verified token → local user row (created on first request) → roles from the database."""
    repo = IdentityRepository(session)
    user = await repo.ensure_user(principal.user_id)
    roles = frozenset(await repo.roles_of(user.id))
    await session.commit()
    if user.status is not UserStatus.ACTIVE:
        raise AppError(
            status=403,
            code="account_suspended",
            title="This account is suspended",
            detail="Contact support if you think this is a mistake.",
        )
    return AuthenticatedUser(user_id=user.id, roles=roles, permissions=permissions_for(roles))


CurrentUser = Annotated[AuthenticatedUser, Depends(get_current_user)]


def require(*needed: Permission) -> Callable[[AuthenticatedUser], Awaitable[AuthenticatedUser]]:
    """Dependency factory: the caller must hold every listed permission."""

    async def checker(user: CurrentUser) -> AuthenticatedUser:
        missing = [p for p in needed if p not in user.permissions]
        if missing:
            raise AppError(
                status=403,
                code="forbidden",
                title="You are not allowed to do this",
                detail=f"Missing permission: {', '.join(missing)}",
            )
        return user

    return checker
