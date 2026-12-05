import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.models import (
    DeletedAccount,
    LearnerProfile,
    User,
    UserRole,
    UserStatus,
)
from deutschai.modules.identity.permissions import Role
from deutschai.platform.errors import AppError, must_exist
from deutschai.platform.pagination import PageParams, keyset_page

LAST_SEEN_RESOLUTION = timedelta(minutes=5)


class IdentityRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def ensure_user(self, user_id: uuid.UUID) -> tuple[User, bool]:
        """The user row, created on first sight (idempotent), with ``last_seen_at`` refreshed at
        most every ``LAST_SEEN_RESOLUTION``. Returns the row and whether anything was written:
        most requests only read (docs/PERFORMANCE.md)."""
        now = datetime.now(UTC)
        user = await self.session.get(User, user_id)
        if user is None:
            if await self.session.get(DeletedAccount, user_id) is not None:
                raise AppError(
                    status=401,
                    code="account_deleted",
                    title="This account has been deleted",
                    detail="Sign up again to start a new account.",
                )
            await self.session.execute(
                insert(User)
                .values(id=user_id, status=UserStatus.ACTIVE, last_seen_at=now)
                .on_conflict_do_nothing(index_elements=[User.id])
            )
            user = await self.session.get(User, user_id, populate_existing=True)
            return must_exist(user, "user"), True
        if user.last_seen_at is None or user.last_seen_at < now - LAST_SEEN_RESOLUTION:
            await self.session.execute(
                update(User).where(User.id == user_id).values(last_seen_at=now)
            )
            user.last_seen_at = now
            return user, True
        return user, False

    async def get_user(self, user_id: uuid.UUID) -> User | None:
        return await self.session.get(User, user_id)

    async def roles_of(self, user_id: uuid.UUID) -> list[Role]:
        rows = await self.session.scalars(
            select(UserRole.role).where(UserRole.user_id == user_id).order_by(UserRole.role)
        )
        return list(rows.all())

    async def grant_role(
        self, user_id: uuid.UUID, role: Role, granted_by: uuid.UUID | None
    ) -> None:
        await self.session.execute(
            insert(UserRole)
            .values(user_id=user_id, role=role, granted_by=granted_by)
            .on_conflict_do_nothing(index_elements=[UserRole.user_id, UserRole.role])
        )

    async def revoke_role(self, user_id: uuid.UUID, role: Role) -> bool:
        result = await self.session.execute(
            delete(UserRole).where(UserRole.user_id == user_id, UserRole.role == role)
        )
        return bool(result.rowcount)  # type: ignore[attr-defined]

    async def set_status(self, user_id: uuid.UUID, status: UserStatus) -> None:
        await self.session.execute(update(User).where(User.id == user_id).values(status=status))

    async def get_profile(self, user_id: uuid.UUID) -> LearnerProfile | None:
        return await self.session.get(LearnerProfile, user_id)

    async def upsert_profile(self, user_id: uuid.UUID, values: dict[str, object]) -> LearnerProfile:
        stmt = insert(LearnerProfile).values(user_id=user_id, **values)
        stmt = stmt.on_conflict_do_update(
            index_elements=[LearnerProfile.user_id],
            set_={**values, "updated_at": datetime.now(UTC)},
        )
        await self.session.execute(stmt)
        profile = await self.session.get(LearnerProfile, user_id, populate_existing=True)
        return must_exist(profile, "profile")

    async def find_users(
        self, q: str | None, role: Role | None, params: PageParams
    ) -> tuple[list[tuple[User, str | None, list[Role]]], str | None]:
        """Users matching an ID or part of a display name, and/or holding a role, newest
        first, with their display names and roles."""
        stmt = select(User)
        text = (q or "").strip()
        if text:
            try:
                stmt = stmt.where(User.id == uuid.UUID(text))
            except ValueError:
                pattern = "%" + text.replace("\\", "").replace("%", "").replace("_", "") + "%"
                stmt = stmt.where(
                    User.id.in_(
                        select(LearnerProfile.user_id).where(
                            func.lower(LearnerProfile.display_name).like(pattern.lower())
                        )
                    )
                )
        if role is not None:
            stmt = stmt.where(User.id.in_(select(UserRole.user_id).where(UserRole.role == role)))
        users, cursor = await keyset_page(self.session, stmt, [User.created_at, User.id], params)
        ids = [u.id for u in users]
        names = dict(
            (
                await self.session.execute(
                    select(LearnerProfile.user_id, LearnerProfile.display_name).where(
                        LearnerProfile.user_id.in_(ids)
                    )
                )
            ).all()
        )
        roles: dict[uuid.UUID, list[Role]] = {}
        for user_id, r in (
            await self.session.execute(
                select(UserRole.user_id, UserRole.role).where(UserRole.user_id.in_(ids))
            )
        ).all():
            roles.setdefault(user_id, []).append(r)
        return [(u, names.get(u.id), sorted(roles.get(u.id, []))) for u in users], cursor
