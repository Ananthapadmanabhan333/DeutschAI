"""The learner's daily goal, streak, XP and milestones (PRD M12, docs/MOTIVATION.md).

Counts come from each module's ``public.daily_activity``; the rules are in ``rules.py``. The
result is worked out on every request from the stored learning data, so it is the same on
every device and includes work synced later from offline.
"""

import uuid
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement import rules
from deutschai.modules.engagement.gamification import Gamification, LevelOut, level_out
from deutschai.modules.engagement.models import (
    Achievement,
    AchievementStatus,
    GoalHistory,
    Notification,
    NotificationCategory,
    UserAchievement,
)
from deutschai.modules.exams import public as exams_public
from deutschai.modules.identity.public import learning_goals
from deutschai.modules.insights import public as insights_public
from deutschai.modules.learning import public as learning_public
from deutschai.modules.speech import public as speech_public
from deutschai.modules.tutor import public as tutor_public
from deutschai.modules.writing import public as writing_public
from deutschai.platform.activity import DayCounts, merge
from deutschai.platform.config import Settings

FROM_THE_START = date(2000, 1, 1)


class TodayOut(BaseModel):
    date: date
    minutes: int
    goal_minutes: int
    goal_met: bool
    minutes_left: int
    xp: int


class DayOut(BaseModel):
    date: date
    minutes: int
    goal_minutes: int
    goal_met: bool
    frozen: bool


class StreakOut(BaseModel):
    current: int
    longest: int
    status: Literal["done_today", "keep_going", "restart", "new"]
    freezes_left: int
    freezes_per_month: int
    frozen_days: list[date]


class MilestoneOut(BaseModel):
    code: str
    title: str
    description: str


class MotivationOut(BaseModel):
    today: TodayOut
    streak: StreakOut
    week: list[DayOut]
    xp_total: int  # from the XP ledger: checked work plus quest bonuses
    level: LevelOut
    goal_choices: list[int]
    new_milestones: list[MilestoneOut]


@dataclass
class Snapshot:
    """What the rules worked out for one learner at one moment."""

    today: date
    tz: str
    goal_minutes: int
    days: dict[date, rules.Day]
    streak: rules.Streak
    counts: DayCounts


async def activity(session: AsyncSession, user_id: uuid.UUID, tz: str) -> DayCounts:
    """Every module's daily counts for the learner, merged."""
    return merge(
        await learning_public.daily_activity(session, user_id, tz),
        await insights_public.daily_activity(session, user_id, tz),
        await writing_public.daily_activity(session, user_id, tz),
        await speech_public.daily_activity(session, user_id, tz),
        await tutor_public.daily_activity(session, user_id, tz),
        await exams_public.daily_activity(session, user_id, tz),
    )


async def ensure_milestones(session: AsyncSession) -> None:
    """Adds any milestone the rules know that the catalogue lacks (migration 0012 seeds them;
    this keeps a wiped or older database working). Existing rows, retired ones included, are
    left as staff set them."""
    await session.execute(
        insert(Achievement)
        .values(
            [
                {
                    "id": uuid.uuid4(),
                    "code": m.code,
                    "title": m.title,
                    "description": m.description,
                    "status": AchievementStatus.ACTIVE,
                }
                for m in rules.MILESTONES
            ]
        )
        .on_conflict_do_nothing(index_elements=[Achievement.code])
    )


class MotivationService:
    def __init__(
        self,
        session: AsyncSession,
        settings: Settings,
        user_id: uuid.UUID,
        now: datetime | None = None,
    ) -> None:
        self.session = session
        self.settings = settings
        self.user_id = user_id
        self.now = now or datetime.now(UTC)

    async def snapshot(self) -> Snapshot:
        goals = await learning_goals(self.session, self.user_id)
        tz = goals.timezone
        today = self.now.astimezone(ZoneInfo(tz)).date()
        history = await self._goal_history(goals.daily_goal_minutes, today)
        counts = await activity(self.session, self.user_id, tz)

        def goal_on(d: date) -> int:
            goal = history[0][1]
            for start, minutes in history:
                if start <= d:
                    goal = minutes
            return goal

        days = {
            d: rules.Day(d, rules.minutes(c), rules.xp(c), goal_on(d))
            for d, c in counts.items()
            if d <= today
        }
        streak = rules.streak(days, today, self.settings.streak_freezes_per_month)
        return Snapshot(today, tz, goal_on(today), days, streak, counts)

    async def _goal_history(self, current: int, today: date) -> list[tuple[date, int]]:
        """The goal over time; a changed goal applies from today on."""
        rows = (
            await self.session.execute(
                select(GoalHistory.effective_from, GoalHistory.goal_minutes)
                .where(GoalHistory.user_id == self.user_id)
                .order_by(GoalHistory.effective_from)
            )
        ).all()
        history = [(r[0], r[1]) for r in rows]
        if not history or history[-1][1] != current:
            start = today if history else FROM_THE_START
            stmt = insert(GoalHistory).values(
                user_id=self.user_id, effective_from=start, goal_minutes=current
            )
            await self.session.execute(
                stmt.on_conflict_do_update(
                    index_elements=[GoalHistory.user_id, GoalHistory.effective_from],
                    set_={"goal_minutes": current},
                )
            )
            history = [h for h in history if h[0] != start] + [(start, current)]
        return history

    async def summary(self) -> MotivationOut:
        snap = await self.snapshot()
        new = await self.award(snap)
        ledger = await Gamification(self.session, self.user_id).sync(snap)
        await self.session.commit()
        xp_total = sum(sum(sources.values()) for sources in ledger.values())
        today = snap.days.get(snap.today) or rules.Day(snap.today, 0, 0, snap.goal_minutes)
        frozen = set(snap.streak.frozen_days)
        week = []
        for offset in range(6, -1, -1):
            d = snap.today - timedelta(days=offset)
            row = snap.days.get(d)
            week.append(
                DayOut(
                    date=d,
                    minutes=row.minutes if row else 0,
                    goal_minutes=row.goal_minutes if row else snap.goal_minutes,
                    goal_met=bool(row and row.goal_met),
                    frozen=d in frozen,
                )
            )
        recent = snap.today - timedelta(days=31)
        return MotivationOut(
            today=TodayOut(
                date=snap.today,
                minutes=today.minutes,
                goal_minutes=snap.goal_minutes,
                goal_met=today.minutes >= snap.goal_minutes,
                minutes_left=max(0, snap.goal_minutes - today.minutes),
                xp=sum(ledger.get(snap.today, {}).values()),
            ),
            streak=StreakOut(
                current=snap.streak.current,
                longest=snap.streak.longest,
                status=snap.streak.status,  # type: ignore[arg-type]
                freezes_left=snap.streak.freezes_left,
                freezes_per_month=snap.streak.freezes_per_month,
                frozen_days=[d for d in snap.streak.frozen_days if d >= recent],
            ),
            week=week,
            xp_total=xp_total,
            level=level_out(xp_total),
            goal_choices=list(rules.GOAL_CHOICES),
            new_milestones=new,
        )

    async def award(self, snap: Snapshot) -> list[MilestoneOut]:
        """Awards milestones reached and not yet earned, each with an in-app notification.
        Only milestones active in the catalogue are awarded."""
        totals: dict[str, float] = {}
        for counts in snap.counts.values():
            for name, value in counts.items():
                totals[name] = totals.get(name, 0.0) + value
        facts = rules.Facts(
            totals=totals,
            longest_streak=snap.streak.longest,
            goal_days=sum(1 for d in snap.days.values() if d.goal_met),
            mastered_nouns=await learning_public.mastered_nouns(self.session, self.user_id),
            best_writing_percent=await writing_public.best_percent_by_level(
                self.session, self.user_id
            ),
        )
        reached = {m.code for m in rules.MILESTONES if m.reached(facts)}
        if not reached:
            return []
        await ensure_milestones(self.session)
        catalogue = {
            a.code: a
            for a in (
                await self.session.scalars(
                    select(Achievement).where(
                        Achievement.code.in_(reached),
                        Achievement.status == AchievementStatus.ACTIVE,
                    )
                )
            ).all()
        }
        earned = set(
            (
                await self.session.scalars(
                    select(UserAchievement.achievement_id).where(
                        UserAchievement.user_id == self.user_id
                    )
                )
            ).all()
        )
        out: list[MilestoneOut] = []
        for code in sorted(reached):
            achievement = catalogue.get(code)
            if achievement is None or achievement.id in earned:
                continue
            inserted = await self.session.scalar(
                insert(UserAchievement)
                .values(user_id=self.user_id, achievement_id=achievement.id)
                .on_conflict_do_nothing()
                .returning(UserAchievement.achievement_id)
            )
            if inserted is None:
                continue  # awarded by a request running at the same time
            self.session.add(
                Notification(
                    user_id=self.user_id,
                    category=NotificationCategory.ACHIEVEMENT,
                    title=f"Milestone: {achievement.title}",
                    body=achievement.description,
                    data={"kind": "achievement", "code": code, "url": "/achievements"},
                )
            )
            out.append(
                MilestoneOut(
                    code=code, title=achievement.title, description=achievement.description
                )
            )
        return out
