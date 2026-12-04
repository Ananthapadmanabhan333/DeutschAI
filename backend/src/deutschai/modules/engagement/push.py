"""Notifications with deep links, and push delivery (PRD PLT-FR-06, docs/OFFLINE.md).

``notify`` creates the in-app notification and hands it to the push sender for every device the
learner registered. ``data["url"]`` is the app path the notification opens ("/review",
"/exams"). Delivery is off until FCM and APNs credentials exist (``push_provider = "off"``);
"log" records what would be sent, for local testing. The rules that create reminders are in
``reminder_candidates`` and run from ``python -m deutschai.reminders`` until a scheduler exists.
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Protocol

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import Notification, NotificationCategory, PushDevice
from deutschai.modules.exams.public import exam_status, learners_with_exam_dates
from deutschai.modules.learning.public import due_card_counts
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
) -> Notification:
    """An in-app notification, also pushed to the learner's registered devices."""
    row = Notification(
        user_id=user_id,
        category=NotificationCategory.LEARNING,
        title=title,
        body=body,
        data={"kind": kind, "url": url},
    )
    session.add(row)
    await session.flush()
    devices = (await session.scalars(select(PushDevice).where(PushDevice.user_id == user_id))).all()
    await sender.send([PushMessage(d.token, d.platform, title, body, url) for d in devices])
    return row


@dataclass(frozen=True)
class Reminder:
    user_id: uuid.UUID
    kind: str  # one notification of each kind per learner per day
    title: str
    body: str
    url: str


EXAM_DAYS = (28, 7, 1)


async def reminder_candidates(
    session: AsyncSession, settings: Settings, now: datetime
) -> list[Reminder]:
    """Reviews waiting (learners with cards due), and exam countdowns at 28, 7 and 1 days."""
    out: list[Reminder] = []
    for user_id, count in (await due_card_counts(session, now)).items():
        out.append(
            Reminder(
                user_id,
                "review_due",
                f"{count} {'word' if count == 1 else 'words'} to review",
                "A few minutes of review now keeps them in your memory.",
                "/review",
            )
        )
    for learner in await learners_with_exam_dates(session):
        status = await exam_status(session, settings, learner, now)
        if status is None or status.days_left not in EXAM_DAYS:
            continue
        days = status.days_left
        out.append(
            Reminder(
                learner,
                f"exam_{days}",
                f"Your {status.short_name} exam is in {days} day{'s' if days != 1 else ''}",
                "Take a timed mock this week."
                if days > 2
                else "Keep it light today: review what you know and rest.",
                "/exams",
            )
        )
    return out


async def send_reminders(
    session: AsyncSession, settings: Settings, sender: PushSender, now: datetime
) -> int:
    """Creates today's reminders once each (by kind) and pushes them."""
    today = datetime.combine(now.date(), datetime.min.time(), UTC)
    sent = 0
    for r in await reminder_candidates(session, settings, now):
        exists = await session.scalar(
            select(Notification.id).where(
                Notification.user_id == r.user_id,
                Notification.created_at >= today,
                Notification.created_at < today + timedelta(days=1),
                Notification.data["kind"].astext == r.kind,
            )
        )
        if exists is not None:
            continue
        await notify(session, sender, r.user_id, kind=r.kind, title=r.title, body=r.body, url=r.url)
        sent += 1
    await session.commit()
    return sent
