import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import (
    Achievement,
    AchievementStatus,
    Notification,
    NotificationCategory,
    UserAchievement,
)
from deutschai.platform.pagination import PageParams, keyset_page


class EngagementRepository:
    """Notifications and earned achievements, scoped to one user."""

    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def notify(
        self,
        category: NotificationCategory,
        title: str,
        body: str,
        data: dict[str, Any] | None = None,
    ) -> Notification:
        row = Notification(
            user_id=self.user_id, category=category, title=title, body=body, data=data or {}
        )
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def list_notifications(
        self, params: PageParams, unread_only: bool
    ) -> tuple[list[Notification], str | None]:
        stmt = select(Notification).where(Notification.user_id == self.user_id)
        if unread_only:
            stmt = stmt.where(Notification.read_at.is_(None))
        return await keyset_page(
            self.session, stmt, [Notification.created_at, Notification.id], params
        )

    async def mark_read(self, notification_id: uuid.UUID) -> Notification | None:
        await self.session.execute(
            update(Notification)
            .where(
                Notification.id == notification_id,
                Notification.user_id == self.user_id,
                Notification.read_at.is_(None),
            )
            .values(read_at=datetime.now(UTC))
        )
        return await self.session.scalar(
            select(Notification)
            .where(Notification.id == notification_id, Notification.user_id == self.user_id)
            .execution_options(populate_existing=True)
        )

    async def mark_all_read(self) -> int:
        result = await self.session.execute(
            update(Notification)
            .where(Notification.user_id == self.user_id, Notification.read_at.is_(None))
            .values(read_at=datetime.now(UTC))
        )
        return int(result.rowcount)  # type: ignore[attr-defined]

    async def award(self, achievement_id: uuid.UUID) -> None:
        """Idempotent. Used by awarding rules once they exist."""
        await self.session.execute(
            insert(UserAchievement)
            .values(user_id=self.user_id, achievement_id=achievement_id)
            .on_conflict_do_nothing()
        )

    async def earned(self) -> list[tuple[Achievement, datetime]]:
        rows = await self.session.execute(
            select(Achievement, UserAchievement.awarded_at)
            .join(UserAchievement, UserAchievement.achievement_id == Achievement.id)
            .where(UserAchievement.user_id == self.user_id)
            .order_by(UserAchievement.awarded_at.desc())
        )
        return [(r[0], r[1]) for r in rows.all()]


class AchievementCatalog:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list(
        self, params: PageParams, *, active_only: bool
    ) -> tuple[list[Achievement], str | None]:
        stmt = select(Achievement)
        if active_only:
            stmt = stmt.where(Achievement.status == AchievementStatus.ACTIVE)
        return await keyset_page(
            self.session, stmt, [Achievement.created_at, Achievement.id], params
        )

    async def get(self, achievement_id: uuid.UUID) -> Achievement | None:
        return await self.session.get(Achievement, achievement_id)

    async def create(self, code: str, title: str, description: str) -> Achievement:
        row = Achievement(code=code, title=title, description=description)
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def update(self, row: Achievement, values: dict[str, Any]) -> Achievement:
        for name, value in values.items():
            setattr(row, name, value)
        await self.session.flush()
        await self.session.refresh(row)
        return row
