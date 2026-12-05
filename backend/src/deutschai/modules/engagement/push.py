"""Notifications with deep links, and push delivery (PRD PLT-FR-06, docs/OFFLINE.md).

``notify`` creates the in-app notification and hands it to the push sender for every device the
learner registered. ``data["url"]`` is the app path the notification opens ("/review",
"/exams"). Delivery is off until FCM and APNs credentials exist (``push_provider = "off"``);
"log" records what would be sent, for local testing. The rules that create reminders are in
``reminder_for`` (docs/MOTIVATION.md) and run hourly from ``python -m deutschai.reminders`` until a
scheduler exists.
"""

import uuid
from dataclasses import dataclass, replace
from datetime import datetime, time, timedelta
from typing import Protocol
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import (
    Notification,
    NotificationCategory,
    PushDevice,
    ReminderFrequency,
    ReminderSettings,
)
from deutschai.modules.engagement.motivation import MotivationService
from deutschai.modules.exams.public import exam_status, learners_with_exam_dates
from deutschai.modules.identity.public import learning_goals
from deutschai.modules.learning.public import due_card_counts, recently_active
from deutschai.platform.config import Settings
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.push")


@dataclass(frozen=True)
class PushMessage:
    token: str
    platform: str
    title: str
    body: str
    url: str


class PushSender(Protocol):
    async def send(self, messages: list[PushMessage]) -> int: ...


class NoPush:
    """Delivery off: nothing leaves the server."""

    async def send(self, messages: list[PushMessage]) -> int:
        return 0


class LogPush:
    """Records what would be sent (no tokens or text in the log, only counts and paths)."""

    async def send(self, messages: list[PushMessage]) -> int:
        for m in messages:
            log.info("push.would_send", platform=m.platform, url=m.url)
        return len(messages)


def push_sender(settings: Settings) -> PushSender:
    return LogPush() if settings.push_provider == "log" else NoPush()


async def notify(
    session: AsyncSession,
    sender: PushSender,
    user_id: uuid.UUID,
    *,
    kind: str,
    title: str,
    body: str,
    url: str,
    extra: dict[str, str] | None = None,
    category: NotificationCategory = NotificationCategory.LEARNING,
) -> Notification:
    """An in-app notification, also pushed to the learner's registered devices."""
    data = {"kind": kind, "url": url} | (extra or {})
    row = Notification(
        user_id=user_id,
        category=category,
        title=title,
        body=body,
        data=data,
    )
    session.add(row)
    await session.flush()
    devices = (await session.scalars(select(PushDevice).where(PushDevice.user_id == user_id))).all()
    await sender.send([PushMessage(d.token, d.platform, title, body, url) for d in devices])
    return row


@dataclass(frozen=True)
class Reminder:
    user_id: uuid.UUID
    reason: str  # exam_28, exam_7, exam_1, streak, reviews, goal
    title: str
    body: str
    url: str
    day: str = ""  # the learner's local date it is for


EXAM_DAYS = (28, 7, 1)
REMINDER_KIND = "daily_reminder"
ACTIVE_DAYS = 14  # learners who studied this recently may get a goal reminder
FEWER_EVERY_DAYS = 3


def in_quiet_hours(now: time, quiet_from: time, quiet_until: time) -> bool:
    """Whether a local time falls in quiet hours (which may run past midnight)."""
    if quiet_from == quiet_until:
        return False
    if quiet_from < quiet_until:
        return quiet_from <= now < quiet_until
    return now >= quiet_from or now < quiet_until


async def reminder_settings(session: AsyncSession, user_id: uuid.UUID) -> ReminderSettings:
    """The learner's reminder settings, or the defaults (not stored)."""
    row = await session.get(ReminderSettings, user_id)
    return row or ReminderSettings(
        user_id=user_id,
        frequency=ReminderFrequency.DAILY,
        remind_at=time(19, 0),
        quiet_from=time(22, 0),
        quiet_until=time(7, 0),
        weekly_summary=True,
    )


async def reminder_for(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID, now: datetime, due: int
) -> Reminder | None:
    """Today's one learning reminder for a learner, if one is due now (PRD GAM-FR-06).

    Nothing is sent before the learner's chosen time, in quiet hours, when reminders are off,
    or when one was already sent today (every third day with "fewer"). The most useful message
    wins: an exam countdown, then a streak to keep, then reviews due, then the daily goal. Once
    today's goal is met only the exam countdown is sent. The wording states facts and never
    blames the learner (GAM-NFR-01).
    """
    prefs = await reminder_settings(session, user_id)
    if prefs.frequency is ReminderFrequency.OFF:
        return None
    goals = await learning_goals(session, user_id)
    tz = ZoneInfo(goals.timezone)
    local = now.astimezone(tz)
    if local.time() < prefs.remind_at or in_quiet_hours(
        local.time(), prefs.quiet_from, prefs.quiet_until
    ):
        return None
    # Each reminder records the learner's local day, so the cap follows their calendar.
    days = 1 if prefs.frequency is ReminderFrequency.DAILY else FEWER_EVERY_DAYS
    recent = [(local.date() - timedelta(days=i)).isoformat() for i in range(days)]
    already = await session.scalar(
        select(Notification.id).where(
            Notification.user_id == user_id,
            Notification.created_at >= now - timedelta(days=days + 1),
            Notification.data["kind"].astext == REMINDER_KIND,
            Notification.data["day"].astext.in_(recent),
        )
    )
    if already is not None:
        return None

    reminder = await _message(session, settings, user_id, now, due)
    return replace(reminder, day=local.date().isoformat()) if reminder else None


async def _message(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID, now: datetime, due: int
) -> Reminder | None:
    """The one message worth sending now, by priority."""
    status = await exam_status(session, settings, user_id, now)
    if status is not None and status.days_left in EXAM_DAYS:
        n = status.days_left
        return Reminder(
            user_id,
            f"exam_{n}",
            f"Your {status.short_name} exam is in {n} day{'s' if n != 1 else ''}",
            "A timed mock this week shows where you stand."
            if n > 2
            else "Keep it light today: review what you know and rest.",
            "/exams",
        )
    snap = await MotivationService(session, settings, user_id, now).snapshot()
    today = snap.days.get(snap.today)
    minutes_done = today.minutes if today else 0
    left = max(0, snap.goal_minutes - minutes_done)
    if left == 0:
        return None
    if snap.streak.current >= 2:
        return Reminder(
            user_id,
            "streak",
            f"Day {snap.streak.current + 1} of your streak",
            f"{left} minutes of practice today keeps it going.",
            "/review" if due else "/practice",
        )
    if due:
        return Reminder(
            user_id,
            "reviews",
            f"{due} {'word' if due == 1 else 'words'} to review",
            "A few minutes of review now keeps them in your memory.",
            "/review",
        )
    return Reminder(
        user_id,
        "goal",
        f"{left} minutes to today's goal",
        "Pick up where you left off whenever suits you.",
        "/practice",
    )


async def send_reminders(
    session: AsyncSession, settings: Settings, sender: PushSender, now: datetime
) -> int:
    """Sends the learning reminders due now. Safe to run every hour: each learner gets at
    most one a day (or every third day with "fewer")."""
    due = await due_card_counts(session, now)
    learners = (
        set(due)
        | set(await learners_with_exam_dates(session))
        | await recently_active(session, now - timedelta(days=ACTIVE_DAYS))
    )
    sent = 0
    for user_id in sorted(learners):
        reminder = await reminder_for(session, settings, user_id, now, due.get(user_id, 0))
        if reminder is None:
            continue
        await notify(
            session,
            sender,
            user_id,
            kind=REMINDER_KIND,
            title=reminder.title,
            body=reminder.body,
            url=reminder.url,
            extra={"reason": reminder.reason, "day": reminder.day},
        )
        sent += 1
    await session.commit()
    return sent
