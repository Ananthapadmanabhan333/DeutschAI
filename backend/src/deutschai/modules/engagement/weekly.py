"""The weekly summary (PRD ANL-FR-05; docs/ANALYTICS.md): last week's wins, gaps and next
week's focus, every Monday in the app and as a push for learners who keep it on.

Weeks run Monday to Sunday in the learner's time zone. Figures come from the same activity the
daily goal uses (docs/MOTIVATION.md); the wording states facts and never blames the learner.
"""

import uuid
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import Achievement, Notification, UserAchievement
from deutschai.modules.engagement.motivation import MotivationService
from deutschai.modules.engagement.push import (
    PushSender,
    in_quiet_hours,
    notify,
    reminder_settings,
)
from deutschai.modules.exams import public as exams_public
from deutschai.modules.identity.public import learning_goals
from deutschai.modules.learning import public as learning_public
from deutschai.modules.speech import public as speech_public
from deutschai.modules.tutor import public as tutor_public
from deutschai.modules.writing import public as writing_public
from deutschai.platform.config import Settings

KIND = "weekly_summary"
SEND_FROM = time(9, 0)  # Monday morning, learner's time
URL = "/progress#week"
LABELS = {
    "gender": "noun genders",
    "case": "cases",
    "adjective_ending": "adjective endings",
    "verb_position": "verb position",
    "conjugation": "verb forms",
    "preposition": "prepositions",
    "spelling": "spelling",
    "vocabulary": "word choice",
    "other": "other mistakes",
}


class MistakeTrend(BaseModel):
    category: str
    count: int  # new mistakes this week
    previous: int  # the week before


class WeeklySummaryOut(BaseModel):
    week_start: date
    week_end: date
    which: Literal["last", "current"]
    minutes: int
    planned_minutes: int  # the daily goal summed over the week's days so far
    days_goal_met: int
    active_days: int
    lessons_completed: int
    texts_written: int
    speaking_tasks: int
    cards_reviewed: int
    mocks_completed: int
    streak: int
    milestones: list[str]
    mistakes: list[MistakeTrend]  # this week's most frequent, at most 3
    focus: str | None  # an error category to practise next
    exam_days_left: int | None


async def weekly_summary(
    session: AsyncSession,
    settings: Settings,
    user_id: uuid.UUID,
    which: Literal["last", "current"] = "last",
    now: datetime | None = None,
) -> WeeklySummaryOut:
    now = now or datetime.now(UTC)
    snap = await MotivationService(session, settings, user_id, now).snapshot()
    tz = ZoneInfo(snap.tz)
    monday = snap.today - timedelta(days=snap.today.weekday())
    start = monday - timedelta(days=7) if which == "last" else monday
    end = start + timedelta(days=6)
    last_day = min(end, snap.today)
    days = [start + timedelta(days=i) for i in range((last_day - start).days + 1)]

    def total(name: str) -> int:
        return int(sum(snap.counts.get(d, {}).get(name, 0) for d in days))

    rows = [snap.days.get(d) for d in days]
    minutes = sum(r.minutes for r in rows if r)
    planned = sum(r.goal_minutes if r else snap.goal_minutes for r in rows)

    since = datetime.combine(start, time(0), tz)
    until = datetime.combine(end + timedelta(days=1), time(0), tz)
    this_week = await learning_public.mistake_counts(session, user_id, since, until)
    before = await learning_public.mistake_counts(
        session, user_id, since - timedelta(days=7), since
    )
    top = sorted(this_week.items(), key=lambda kv: (-kv[1], kv[0]))[:3]
    open_categories = await learning_public.unresolved_mistake_categories(session, user_id)
    focus = (
        top[0][0] if top else max(open_categories, key=lambda c: open_categories[c], default=None)
    )

    earned = await session.scalars(
        select(Achievement.title)
        .join(UserAchievement, UserAchievement.achievement_id == Achievement.id)
        .where(
            UserAchievement.user_id == user_id,
            UserAchievement.awarded_at >= since,
            UserAchievement.awarded_at < until,
        )
        .order_by(UserAchievement.awarded_at)
    )
    goals = await learning_goals(session, user_id)
    exam_days = (goals.exam_date - snap.today).days if goals.exam_date else None
    return WeeklySummaryOut(
        week_start=start,
        week_end=end,
        which=which,
        minutes=minutes,
        planned_minutes=planned,
        days_goal_met=sum(1 for r in rows if r and r.goal_met),
        active_days=sum(1 for r in rows if r and r.minutes > 0),
        lessons_completed=total("lessons_completed"),
        texts_written=total("texts_written"),
        speaking_tasks=total("speaking_tasks"),
        cards_reviewed=total("cards_reviewed"),
        mocks_completed=total("mocks_completed"),
        streak=snap.streak.current,
        milestones=list(earned.all()),
        mistakes=[MistakeTrend(category=c, count=n, previous=before.get(c, 0)) for c, n in top],
        focus=focus,
        exam_days_left=exam_days if exam_days is not None and exam_days >= 0 else None,
    )


def message(summary: WeeklySummaryOut) -> tuple[str, str]:
    """The notification: a factual line about last week, and next week's focus."""
    if summary.active_days == 0:
        title = "A new week to practise"
        body = "Last week was quiet. Ten minutes today is a good start."
    else:
        parts = [f"{summary.minutes} minutes on {summary.active_days} days"]
        if summary.lessons_completed:
            n = summary.lessons_completed
            parts.append(f"{n} lesson{'s' if n != 1 else ''}")
        produced = summary.texts_written + summary.speaking_tasks
        if produced:
            parts.append(f"{produced} text{'s' if produced != 1 else ''} or spoken answers")
        title = "Your week in German"
        body = f"Last week: {', '.join(parts)}."
        if summary.days_goal_met:
            body += f" Goal met on {summary.days_goal_met} of 7 days."
    if summary.focus:
        body += f" This week: practise {LABELS.get(summary.focus, summary.focus)}."
    if summary.exam_days_left is not None:
        body += f" {summary.exam_days_left} days to your exam."
    return title, body[:1000]


async def _learners(session: AsyncSession, since: datetime) -> set[uuid.UUID]:
    """Learners active in the last two weeks (anything that counts towards the daily goal)."""
    found: set[uuid.UUID] = set()
    for module in (learning_public, tutor_public, writing_public, speech_public, exams_public):
        found |= {u for u, _ in await module.active_user_days(session, "UTC", since)}
    return found


async def send_weekly_summaries(
    session: AsyncSession, settings: Settings, sender: PushSender, now: datetime
) -> int:
    """Sends last week's summary to each learner on Monday from 09:00 their time, outside quiet
    hours, once a week, when they keep it on. Safe to run every hour."""
    sent = 0
    for user_id in sorted(await _learners(session, now - timedelta(days=14))):
        prefs = await reminder_settings(session, user_id)
        if not prefs.weekly_summary:
            continue
        goals = await learning_goals(session, user_id)
        local = now.astimezone(ZoneInfo(goals.timezone))
        if local.weekday() != 0 or local.time() < SEND_FROM:
            continue
        if in_quiet_hours(local.time(), prefs.quiet_from, prefs.quiet_until):
            continue
        week = (local.date() - timedelta(days=7)).isoformat()
        already = await session.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.data["kind"].astext == KIND,
                Notification.data["week"].astext == week,
            )
        )
        if already is not None:
            continue
        summary = await weekly_summary(session, settings, user_id, "last", now)
        title, body = message(summary)
        await notify(
            session,
            sender,
            user_id,
            kind=KIND,
            title=title,
            body=body,
            url=URL,
            extra={"week": week},
        )
        sent += 1
    await session.commit()
    return sent
