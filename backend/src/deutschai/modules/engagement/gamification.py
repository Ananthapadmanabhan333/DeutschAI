"""XP ledger, levels, quests, rewards and the opt-in weekly leaderboard (animation stage 10,
docs/animation/ANIMATION_ARCHITECTURE.md).

Everything is worked out on the server from the learner's checked activity (the same counts
``motivation.py`` uses) and stored idempotently: the ledger is upserted on (user, day, source)
and a quest's bonus on (user, quest, period), so recalculating, retrying or syncing late
offline work never counts anything twice. No endpoint accepts an XP amount.
"""

import random
import uuid
from datetime import date, timedelta
from typing import TYPE_CHECKING, Literal

from pydantic import BaseModel
from sqlalchemy import delete, func, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement import rules
from deutschai.modules.engagement.models import (
    AchievementStatus,
    LeaderboardMember,
    QuestCompletion,
    QuestDefinition,
    QuestPeriod,
    XpLedgerEntry,
)
from deutschai.modules.identity.public import learning_goals

if TYPE_CHECKING:
    from deutschai.modules.engagement.motivation import Snapshot

HISTORY_DAYS = 30
_random = random.SystemRandom()


# --- responses --------------------------------------------------------------------------------


class LevelOut(BaseModel):
    level: int
    xp_total: int
    level_floor: int  # total XP where this level started
    next_level_floor: int  # total XP where the next one starts
    progress: float  # 0 to 1 through this level


class XpDayOut(BaseModel):
    date: date
    xp: int
    sources: dict[str, int]


class RewardOut(BaseModel):
    code: str
    title: str
    description: str
    level: int
    unlocked: bool


class XpOut(BaseModel):
    xp_total: int
    xp_today: int
    level: LevelOut
    days: list[XpDayOut]  # the last 30 days, oldest first, including days without XP
    rewards: list[RewardOut]


class QuestOut(BaseModel):
    code: str
    title: str
    description: str
    period: Literal["daily", "weekly"]
    target: int
    progress: int
    xp: int
    completed: bool


class QuestsOut(BaseModel):
    today: date
    week_start: date
    week_end: date
    daily: list[QuestOut]
    weekly: list[QuestOut]


class LeaderboardEntryOut(BaseModel):
    rank: int
    alias: str
    xp: int
    you: bool


class LeaderboardOut(BaseModel):
    joined: bool
    alias: str | None
    league: str | None
    week_start: date
    week_end: date
    daily_cap: int
    entries: list[LeaderboardEntryOut]  # the top of the league; empty unless joined
    you: LeaderboardEntryOut | None  # your own row, also when outside the top


# --- quests and the ledger --------------------------------------------------------------------


async def ensure_quests(session: AsyncSession) -> None:
    """Adds any quest the rules know that the catalogue lacks (migration 0018 seeds them).
    Existing rows, retired ones included, are left as staff set them."""
    await session.execute(
        insert(QuestDefinition)
        .values(
            [
                {
                    "id": uuid.uuid4(),
                    "code": q.code,
                    "title": q.title,
                    "description": q.description,
                    "period": QuestPeriod(q.period),
                    "target": q.target,
                    "xp": q.xp,
                    "status": AchievementStatus.ACTIVE,
                }
                for q in rules.QUESTS
            ]
        )
        .on_conflict_do_nothing(index_elements=[QuestDefinition.code])
    )


def quest_input(snap: "Snapshot", period: str, day: date) -> rules.QuestInput:
    """The counts and goal days of the period containing ``day``, up to today."""
    counts: dict[str, float] = {}
    goal_days = 0
    for d in rules.period_days(period, day):
        if d > snap.today:
            continue
        for name, value in snap.counts.get(d, {}).items():
            counts[name] = counts.get(name, 0.0) + value
        row = snap.days.get(d)
        if row is not None and row.goal_met:
            goal_days += 1
    return rules.QuestInput(counts, goal_days)


class Gamification:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def catalogue(self) -> list[tuple[QuestDefinition, rules.Quest]]:
        """Active quests whose completion rule this code knows, in the rules' order."""
        await ensure_quests(self.session)
        rows = (
            await self.session.scalars(
                select(QuestDefinition).where(QuestDefinition.status == AchievementStatus.ACTIVE)
            )
        ).all()
        by_code = {r.code: r for r in rows}
        return [(by_code[q.code], q) for q in rules.QUESTS if q.code in by_code]

    async def sync(self, snap: "Snapshot") -> dict[date, dict[str, int]]:
        """Completes the quests the learner has done and brings the ledger up to date.
        Returns XP by day and source, quest bonuses included. Call before committing."""
        await self._complete_quests(snap)
        ledger = self._derive(snap, await self._bonus_by_day())
        await self._write(ledger)
        return ledger

    async def _complete_quests(self, snap: "Snapshot") -> None:
        # This period and the one before it, so work synced late from offline still counts.
        for definition, quest in await self.catalogue():
            step = timedelta(days=1 if quest.period == "daily" else 7)
            for day in (snap.today, snap.today - step):
                if not quest.done(quest_input(snap, quest.period, day)):
                    continue
                last = rules.period_days(quest.period, day)[-1]
                await self.session.execute(
                    insert(QuestCompletion)
                    .values(
                        user_id=self.user_id,
                        quest_id=definition.id,
                        period_key=rules.period_key(quest.period, day),
                        day=min(snap.today, last),
                        xp=definition.xp,
                    )
                    .on_conflict_do_nothing()
                )

    async def _bonus_by_day(self) -> dict[date, int]:
        rows = await self.session.execute(
            select(QuestCompletion.day, func.sum(QuestCompletion.xp))
            .where(QuestCompletion.user_id == self.user_id)
            .group_by(QuestCompletion.day)
        )
        return {d: int(x) for d, x in rows.all()}

    @staticmethod
    def _derive(snap: "Snapshot", bonus: dict[date, int]) -> dict[date, dict[str, int]]:
        ledger: dict[date, dict[str, int]] = {}
        for day, counts in snap.counts.items():
            if day > snap.today:
                continue
            sources = rules.xp_by_source(counts)
            if sources:
                ledger[day] = sources
        for day, xp in bonus.items():
            if xp:
                ledger.setdefault(day, {})[rules.QUEST_SOURCE] = xp
        return ledger

    async def _write(self, ledger: dict[date, dict[str, int]]) -> None:
        """Upserts rows that changed and deletes rows no longer derived."""
        stored = {
            (d, s): x
            for d, s, x in (
                await self.session.execute(
                    select(XpLedgerEntry.day, XpLedgerEntry.source, XpLedgerEntry.xp).where(
                        XpLedgerEntry.user_id == self.user_id
                    )
                )
            ).all()
        }
        wanted = {(d, s): x for d, sources in ledger.items() for s, x in sources.items()}
        changed = [
            {"user_id": self.user_id, "day": d, "source": s, "xp": x}
            for (d, s), x in wanted.items()
            if stored.get((d, s)) != x
        ]
        if changed:
            stmt = insert(XpLedgerEntry).values(changed)
            await self.session.execute(
                stmt.on_conflict_do_update(
                    index_elements=[XpLedgerEntry.user_id, XpLedgerEntry.day, XpLedgerEntry.source],
                    set_={"xp": stmt.excluded.xp, "updated_at": func.now()},
                )
            )
        gone = [key for key in stored if key not in wanted]
        if gone:
            await self.session.execute(
                delete(XpLedgerEntry).where(
                    XpLedgerEntry.user_id == self.user_id,
                    tuple_(XpLedgerEntry.day, XpLedgerEntry.source).in_(gone),
                )
            )

    # --- views ---------------------------------------------------------------------------------

    @staticmethod
    def xp_view(snap: "Snapshot", ledger: dict[date, dict[str, int]]) -> XpOut:
        total = sum(sum(sources.values()) for sources in ledger.values())
        level = rules.level_for(total)
        days = []
        for offset in range(HISTORY_DAYS - 1, -1, -1):
            d = snap.today - timedelta(days=offset)
            sources = ledger.get(d, {})
            days.append(XpDayOut(date=d, xp=sum(sources.values()), sources=dict(sources)))
        return XpOut(
            xp_total=total,
            xp_today=sum(ledger.get(snap.today, {}).values()),
            level=level_out(total),
            days=days,
            rewards=[
                RewardOut(
                    code=r.code,
                    title=r.title,
                    description=r.description,
                    level=r.level,
                    unlocked=level.level >= r.level,
                )
                for r in rules.REWARDS
            ],
        )

    async def quests_view(self, snap: "Snapshot") -> QuestsOut:
        done = {
            (quest_id, key)
            for quest_id, key in (
                await self.session.execute(
                    select(QuestCompletion.quest_id, QuestCompletion.period_key).where(
                        QuestCompletion.user_id == self.user_id
                    )
                )
            ).all()
        }
        daily: list[QuestOut] = []
        weekly: list[QuestOut] = []
        for definition, quest in await self.catalogue():
            data = quest_input(snap, quest.period, snap.today)
            out = QuestOut(
                code=quest.code,
                title=definition.title,
                description=definition.description,
                period=quest.period,  # type: ignore[arg-type]
                target=quest.target,
                progress=quest.progress(data),
                xp=definition.xp,
                completed=(definition.id, rules.period_key(quest.period, snap.today)) in done,
            )
            (daily if quest.period == "daily" else weekly).append(out)
        start = rules.week_start(snap.today)
        return QuestsOut(
            today=snap.today,
            week_start=start,
            week_end=start + timedelta(days=6),
            daily=daily,
            weekly=weekly,
        )

    # --- leaderboard ---------------------------------------------------------------------------

    async def _league(self) -> str:
        goals = await learning_goals(self.session, self.user_id)
        level = goals.current_level or goals.target_level
        return str(level.value if level is not None else "A1")

    async def member(self) -> LeaderboardMember | None:
        return await self.session.get(LeaderboardMember, self.user_id)

    async def join(self) -> LeaderboardMember:
        """Joins with a new pseudonym; joining again keeps the one already chosen."""
        existing = await self.member()
        if existing is not None:
            return existing
        league = await self._league()
        for _ in range(20):
            inserted = await self.session.scalar(
                insert(LeaderboardMember)
                .values(
                    user_id=self.user_id, alias=rules.random_alias(_random.choice), league=league
                )
                .on_conflict_do_nothing()
                .returning(LeaderboardMember.user_id)
            )
            if inserted is not None:
                break
            if await self.member() is not None:
                break  # joined by a request running at the same time
        member = await self.member()
        if member is None:
            raise RuntimeError("No free leaderboard name found")
        return member

    async def rename(self) -> LeaderboardMember | None:
        member = await self.member()
        if member is None:
            return None
        for _ in range(20):
            candidate = rules.random_alias(_random.choice)
            if candidate == member.alias:
                continue
            taken = await self.session.scalar(
                select(LeaderboardMember.user_id).where(LeaderboardMember.alias == candidate)
            )
            if taken is None:
                member.alias = candidate
                await self.session.flush()
                break
        return member

    async def leave(self) -> None:
        await self.session.execute(
            delete(LeaderboardMember).where(LeaderboardMember.user_id == self.user_id)
        )

    async def board(self, today: date) -> LeaderboardOut:
        start = rules.week_start(today)
        end = start + timedelta(days=6)
        empty = LeaderboardOut(
            joined=False,
            alias=None,
            league=None,
            week_start=start,
            week_end=end,
            daily_cap=rules.LEAGUE_DAILY_CAP,
            entries=[],
            you=None,
        )
        member = await self.member()
        if member is None:
            return empty
        league = await self._league()
        if member.league != league:
            member.league = league
            await self.session.flush()

        daily = (
            select(
                XpLedgerEntry.user_id.label("user_id"),
                func.least(func.sum(XpLedgerEntry.xp), rules.LEAGUE_DAILY_CAP).label("xp"),
            )
            .join(LeaderboardMember, LeaderboardMember.user_id == XpLedgerEntry.user_id)
            .where(LeaderboardMember.league == league, XpLedgerEntry.day.between(start, end))
            .group_by(XpLedgerEntry.user_id, XpLedgerEntry.day)
            .subquery()
        )
        weekly = (
            select(daily.c.user_id, func.sum(daily.c.xp).label("xp"))
            .group_by(daily.c.user_id)
            .subquery()
        )
        rows = (
            await self.session.execute(
                select(
                    LeaderboardMember.user_id,
                    LeaderboardMember.alias,
                    func.coalesce(weekly.c.xp, 0),
                )
                .outerjoin(weekly, weekly.c.user_id == LeaderboardMember.user_id)
                .where(LeaderboardMember.league == league)
                .order_by(func.coalesce(weekly.c.xp, 0).desc(), LeaderboardMember.alias)
            )
        ).all()
        ranked = [
            LeaderboardEntryOut(rank=i + 1, alias=alias, xp=int(xp), you=user_id == self.user_id)
            for i, (user_id, alias, xp) in enumerate(rows)
        ]
        return LeaderboardOut(
            joined=True,
            alias=member.alias,
            league=league,
            week_start=start,
            week_end=end,
            daily_cap=rules.LEAGUE_DAILY_CAP,
            entries=ranked[: rules.LEADERBOARD_SIZE],
            you=next((e for e in ranked if e.you), None),
        )


def level_out(total: int) -> LevelOut:
    level = rules.level_for(total)
    return LevelOut(
        level=level.level,
        xp_total=total,
        level_floor=level.floor,
        next_level_floor=level.next_floor,
        progress=round(level.progress(total), 4),
    )
