"""What other modules may use from engagement (ADR-001)."""

import uuid
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import (
    Notification,
    NotificationCategory,
    PushDevice,
    UserAchievement,
)
from deutschai.modules.engagement.motivation import MotivationService
from deutschai.modules.engagement.push import notify, push_sender, reminder_settings
from deutschai.platform.config import Settings

__all__ = ["EngagementSummary", "engagement_summary", "notify_in_app", "notify_with_push"]


async def notify_in_app(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    title: str,
    body: str,
    kind: str,
    url: str | None = None,
) -> None:
    """An in-app notification for the learner (not pushed). The caller commits."""
    data: dict[str, str] = {"kind": kind}
    if url:
        data["url"] = url
    session.add(
        Notification(
            user_id=user_id,
            category=NotificationCategory.SYSTEM,
            title=title[:120],
            body=body[:1000],
            data=data,
        )
    )


async def notify_with_push(
    session: AsyncSession,
    settings: Settings,
    user_id: uuid.UUID,
    *,
    title: str,
    body: str,
    kind: str,
    url: str,
) -> None:
    """An account notification in the app, also pushed to the learner's devices (renewal
    reminders, failed payments). The caller commits."""
    await notify(
        session,
        push_sender(settings),
        user_id,
        kind=kind,
        title=title[:120],
        body=body[:1000],
        url=url,
        category=NotificationCategory.SYSTEM,
    )


@dataclass(frozen=True)
class EngagementSummary:
    today_minutes: int
    goal_minutes: int
    streak_current: int
    streak_longest: int
    xp_total: int
    active_days_30: int
    last_active: date | None
    reminder_frequency: str
    push_devices: int
    milestones: int


async def engagement_summary(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID
) -> EngagementSummary:
    """Practice, streak, reminders and devices for the support console."""
    snap = await MotivationService(session, settings, user_id).snapshot()
    today = snap.days.get(snap.today)
    since = snap.today - timedelta(days=29)
    devices = await session.scalar(
        select(func.count()).select_from(PushDevice).where(PushDevice.user_id == user_id)
    )
    milestones = await session.scalar(
        select(func.count()).select_from(UserAchievement).where(UserAchievement.user_id == user_id)
    )
    prefs = await reminder_settings(session, user_id)
    return EngagementSummary(
        today_minutes=today.minutes if today else 0,
        goal_minutes=snap.goal_minutes,
        streak_current=snap.streak.current,
        streak_longest=snap.streak.longest,
        xp_total=sum(d.xp for d in snap.days.values()),
        active_days_30=sum(1 for d in snap.days if d >= since and snap.days[d].minutes > 0),
        last_active=max(snap.days) if snap.days else None,
        reminder_frequency=prefs.frequency.value,
        push_devices=int(devices or 0),
        milestones=int(milestones or 0),
    )
