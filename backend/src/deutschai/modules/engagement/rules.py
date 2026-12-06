"""Motivation rules (PRD M12, docs/MOTIVATION.md): practice minutes, XP, streaks, milestones.

Everything here is a pure function of the learner's daily activity counts, so results are the
same however late offline work arrives: a day synced later simply gains its credit, and the
streak is worked out again. Nothing is bought, and nothing is lost for good by one busy day.
"""

import math
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import date, timedelta
from typing import Any

# Practice minutes per unit of work (GAM-FR-01: from completed work, not app-open time).
MINUTES: dict[str, float] = {
    "lessons_completed": 3,
    "questions_answered": 0.5,
    "practice_answered": 0.5,
    "cards_reviewed": 0.25,
    "mistakes_resolved": 0.5,
    "listening_seconds": 1 / 60,
    "texts_written": 10,
    "sentences_spoken": 0.5,
    "speaking_tasks": 2,
    "tutor_messages": 1,
    "exam_seconds": 1 / 60,
}
MAX_MINUTES_A_DAY = 600

# XP per unit (GAM-FR-04): weighted towards producing German (writing, speaking, rewrites,
# mocks); quick recognition work earns little and is capped each day.
XP: dict[str, float] = {
    "lessons_completed": 10,
    "exercises_passed": 5,
    "unit_tests_passed": 25,
    "questions_answered": 1,
    "practice_answered": 1,
    "cards_reviewed": 1,
    "mistakes_resolved": 3,
    "listening_seconds": 1 / 60,
    "texts_written": 30,
    "texts_rewritten": 20,
    "sentences_spoken": 3,
    "speaking_tasks": 20,
    "tutor_messages": 2,
    "practice_parts": 15,
    "mock_parts": 40,
}
# Daily XP caps per group of easy, repeatable work.
XP_CAPS: dict[str, tuple[frozenset[str], int]] = {
    "recognition": (frozenset({"questions_answered", "practice_answered", "cards_reviewed"}), 60),
    "tutor": (frozenset({"tutor_messages"}), 30),
    "listening": (frozenset({"listening_seconds"}), 20),
}

GOAL_CHOICES = (5, 15, 30, 45, 60)
FREEZES_PER_MONTH = 2


def minutes(counts: dict[str, float]) -> int:
    total = sum(MINUTES.get(k, 0) * v for k, v in counts.items())
    return min(MAX_MINUTES_A_DAY, int(total + 1e-9))


# Where XP comes from, for the ledger (one row per learner, day and source). Every XP count
# belongs to exactly one source, and each capped group is one source, so a day's sources add
# up to its XP exactly. "quests" is the quest bonus, which is not an activity count.
XP_SOURCES: dict[str, frozenset[str]] = {
    "lessons": frozenset({"lessons_completed", "exercises_passed", "unit_tests_passed"}),
    "recognition": XP_CAPS["recognition"][0],
    "mistakes": frozenset({"mistakes_resolved"}),
    "listening": XP_CAPS["listening"][0],
    "writing": frozenset({"texts_written", "texts_rewritten"}),
    "speaking": frozenset({"sentences_spoken", "speaking_tasks"}),
    "tutor": XP_CAPS["tutor"][0],
    "exams": frozenset({"practice_parts", "mock_parts"}),
}
QUEST_SOURCE = "quests"
SOURCES = (*XP_SOURCES, QUEST_SOURCE)
_CAP_OF = {names: cap for names, cap in XP_CAPS.values()}


def xp_by_source(counts: dict[str, float]) -> dict[str, int]:
    """A day's XP by source, capped groups capped; sources with no XP are left out."""
    out: dict[str, int] = {}
    for source, names in XP_SOURCES.items():
        total = sum(XP.get(k, 0) * counts.get(k, 0) for k in names)
        cap = _CAP_OF.get(names)
        if cap is not None:
            total = min(cap, total)
        value = int(total + 1e-9)
        if value:
            out[source] = value
    return out


def xp(counts: dict[str, float]) -> int:
    return sum(xp_by_source(counts).values())


# --- levels (animation stage 10) --------------------------------------------------------------

XP_PER_LEVEL_STEP = 50


def level_floor(level: int) -> int:
    """Total XP at which ``level`` starts: 0, 50, 200, 450, 800, ... (50 * (n - 1) ** 2)."""
    return XP_PER_LEVEL_STEP * (level - 1) ** 2


@dataclass(frozen=True)
class Level:
    level: int
    floor: int  # XP where this level started
    next_floor: int  # XP where the next one starts

    def progress(self, total: int) -> float:
        return (total - self.floor) / (self.next_floor - self.floor)


def level_for(total: int) -> Level:
    level = max(1, math.isqrt(max(0, total) // XP_PER_LEVEL_STEP) + 1)
    while level_floor(level + 1) <= total:  # isqrt of a floor division can be one short
        level += 1
    while level > 1 and level_floor(level) > total:
        level -= 1
    return Level(level, level_floor(level), level_floor(level + 1))


# --- quests (animation stage 10) --------------------------------------------------------------


@dataclass(frozen=True)
class QuestInput:
    """What a quest is judged on: the period's summed counts and its goal days."""

    counts: dict[str, float]
    goal_days: int


@dataclass(frozen=True)
class Quest:
    code: str
    title: str
    description: str
    period: str  # "daily" or "weekly"
    target: int
    xp: int

    def progress(self, data: QuestInput) -> int:
        return min(self.target, int(QUEST_METRICS[self.code](data) + 1e-9))

    def done(self, data: QuestInput) -> bool:
        return self.progress(data) >= self.target


def _count(*names: str) -> Callable[[QuestInput], float]:
    return lambda d: sum(d.counts.get(n, 0) for n in names)


QUEST_METRICS: dict[str, Callable[[QuestInput], float]] = {
    "daily_lesson": _count("lessons_completed"),
    "daily_reviews": _count("cards_reviewed"),
    "daily_questions": _count("questions_answered", "practice_answered"),
    "daily_goal": lambda d: d.goal_days,
    "weekly_text": _count("texts_written"),
    "weekly_speaking": _count("speaking_tasks"),
    "weekly_lessons": _count("lessons_completed"),
    "weekly_goal_days": lambda d: d.goal_days,
}

QUESTS = [
    Quest("daily_lesson", "Complete a lesson", "Finish one lesson today.", "daily", 1, 20),
    Quest("daily_reviews", "Review 30 words", "Review 30 vocabulary cards today.", "daily", 30, 15),
    Quest(
        "daily_questions",
        "Answer 20 questions",
        "Answer 20 exercise or practice questions today.",
        "daily",
        20,
        15,
    ),
    Quest("daily_goal", "Meet your daily goal", "Reach today's practice minutes.", "daily", 1, 10),
    Quest(
        "weekly_text",
        "Write a text",
        "Write one text this week and read its feedback.",
        "weekly",
        1,
        40,
    ),
    Quest(
        "weekly_speaking",
        "Answer 3 speaking tasks",
        "Answer three speaking tasks aloud this week.",
        "weekly",
        3,
        40,
    ),
    Quest(
        "weekly_lessons", "Complete 5 lessons", "Finish five lessons this week.", "weekly", 5, 50
    ),
    Quest(
        "weekly_goal_days",
        "Meet your goal on 5 days",
        "Reach your daily practice minutes on five days this week.",
        "weekly",
        5,
        50,
    ),
]
QUESTS_BY_CODE = {q.code: q for q in QUESTS}


def week_start(day: date) -> date:
    """The Monday of ``day``'s ISO week."""
    return day - timedelta(days=day.weekday())


def period_key(period: str, day: date) -> str:
    """``2026-12-06`` for a daily quest, ``2026-W49`` for a weekly one."""
    if period == "daily":
        return day.isoformat()
    year, week, _ = day.isocalendar()
    return f"{year}-W{week:02d}"


def period_days(period: str, day: date) -> list[date]:
    if period == "daily":
        return [day]
    start = week_start(day)
    return [start + timedelta(days=i) for i in range(7)]


# --- leaderboard (animation stage 10) ---------------------------------------------------------

# A day counts for at most this much XP on the weekly board, so one day of bulk work can't
# take the week; the learner's own XP and level are not capped.
LEAGUE_DAILY_CAP = 300
LEADERBOARD_SIZE = 20

# Pseudonyms are an adjective and an animal, with the adjective's ending matching the noun's
# gender (no article: -er, -e, -es) and a number. Never free text, so nothing to moderate.
ALIAS_ADJECTIVES = (
    "fleißig",
    "mutig",
    "klug",
    "flink",
    "ruhig",
    "neugierig",
    "fröhlich",
    "schlau",
    "tapfer",
    "freundlich",
    "geduldig",
    "munter",
    "heiter",
    "lustig",
    "stark",
    "wach",
)
ALIAS_NOUNS: tuple[tuple[str, str], ...] = (
    ("der", "Fuchs"),
    ("der", "Igel"),
    ("der", "Dachs"),
    ("der", "Biber"),
    ("der", "Luchs"),
    ("der", "Adler"),
    ("der", "Falke"),
    ("der", "Hase"),
    ("der", "Bär"),
    ("der", "Wolf"),
    ("die", "Eule"),
    ("die", "Katze"),
    ("die", "Möwe"),
    ("die", "Biene"),
    ("die", "Ente"),
    ("die", "Amsel"),
    ("die", "Robbe"),
    ("das", "Reh"),
    ("das", "Eichhörnchen"),
    ("das", "Pferd"),
    ("das", "Lamm"),
    ("das", "Murmeltier"),
    ("das", "Rotkehlchen"),
)
ENDINGS = {"der": "er", "die": "e", "das": "es"}


def alias(adjective: str, article: str, noun: str, number: int) -> str:
    """``("mutig", "die", "Eule", 27)`` → ``"Mutige Eule 27"``."""
    stem = adjective + ENDINGS[article]
    return f"{stem[0].upper()}{stem[1:]} {noun} {number}"


def random_alias(choice: Callable[[Sequence[Any]], Any]) -> str:
    article, noun = choice(ALIAS_NOUNS)
    return alias(choice(ALIAS_ADJECTIVES), article, noun, choice(range(1, 100)))


def week_points(daily_xp: dict[date, int]) -> int:
    """A learner's score on the weekly board: each day's XP up to the daily cap."""
    return sum(min(LEAGUE_DAILY_CAP, max(0, x)) for x in daily_xp.values())


# --- rewards (animation stage 10) -------------------------------------------------------------


@dataclass(frozen=True)
class Reward:
    code: str
    title: str
    description: str
    level: int


# Unlocked by level, which comes only from checked work. Never sold.
REWARDS = [
    Reward("frame_bronze", "Bronze frame", "A bronze ring round your level badge.", 3),
    Reward("theme_dusk", "Dusk map", "The learning map at golden hour, warmer light.", 5),
    Reward("frame_silver", "Silver frame", "A silver ring round your level badge.", 10),
    Reward("theme_night", "Night map", "The learning map at night, every window lit.", 15),
    Reward("frame_gold", "Gold frame", "A gold ring round your level badge.", 20),
]


@dataclass(frozen=True)
class Day:
    day: date
    minutes: int
    xp: int
    goal_minutes: int

    @property
    def goal_met(self) -> bool:
        return self.minutes >= self.goal_minutes


@dataclass
class Streak:
    current: int = 0
    longest: int = 0
    today_done: bool = False
    frozen_days: list[date] = field(default_factory=list)
    freezes_used_this_month: int = 0
    freezes_per_month: int = FREEZES_PER_MONTH

    @property
    def freezes_left(self) -> int:
        return max(0, self.freezes_per_month - self.freezes_used_this_month)

    @property
    def status(self) -> str:
        """done_today; keep_going (a streak waiting for today's goal); restart (an earlier
        streak ended: neutral, never a loss message); new (no streak yet)."""
        if self.today_done:
            return "done_today"
        if self.current:
            return "keep_going"
        return "restart" if self.longest else "new"


def streak(
    days: dict[date, Day], today: date, freezes_per_month: int = FREEZES_PER_MONTH
) -> Streak:
    """Days in a row with the daily goal met, up to today.

    A day without the goal met is covered by a free freeze while the month (local calendar)
    has freezes left and a streak is running; otherwise the streak starts again. Freezes are
    used only when needed, never sold, and come back each month. Today counts once its goal
    is met; until then the streak shown is the one up to yesterday.
    """
    out = Streak(freezes_per_month=freezes_per_month)
    met = sorted(d for d, v in days.items() if v.goal_met and d <= today)
    if not met:
        return out
    used: dict[tuple[int, int], int] = {}
    cursor = met[0]
    while cursor < today:
        day = days.get(cursor)
        if day is not None and day.goal_met:
            out.current += 1
        elif out.current and used.get((cursor.year, cursor.month), 0) < freezes_per_month:
            used[(cursor.year, cursor.month)] = used.get((cursor.year, cursor.month), 0) + 1
            out.frozen_days.append(cursor)
        else:
            out.current = 0
        out.longest = max(out.longest, out.current)
        cursor += timedelta(days=1)
    today_row = days.get(today)
    if today_row is not None and today_row.goal_met:
        out.current += 1
        out.today_done = True
        out.longest = max(out.longest, out.current)
    out.freezes_used_this_month = used.get((today.year, today.month), 0)
    return out


# --- milestones (GAM-FR-05) -------------------------------------------------------------------


@dataclass(frozen=True)
class Facts:
    """Lifetime facts milestones are judged on."""

    totals: dict[str, float]
    longest_streak: int
    goal_days: int
    mastered_nouns: int
    best_writing_percent: dict[str, float]


@dataclass(frozen=True)
class Milestone:
    code: str
    title: str
    description: str

    def reached(self, f: Facts) -> bool:
        return RULES[self.code](f)


WRITING_TARGET_PERCENT = 60  # the pass mark the practice rubrics use

RULES: dict[str, Callable[[Facts], bool]] = {
    "first_lesson": lambda f: f.totals.get("lessons_completed", 0) >= 1,
    "unit_test_passed": lambda f: f.totals.get("unit_tests_passed", 0) >= 1,
    "reviews_500": lambda f: f.totals.get("cards_reviewed", 0) >= 500,
    "nouns_100": lambda f: f.mastered_nouns >= 100,
    "first_text": lambda f: f.totals.get("texts_written", 0) >= 1,
    "first_rewrite": lambda f: f.totals.get("texts_rewritten", 0) >= 1,
    "first_speaking_task": lambda f: f.totals.get("speaking_tasks", 0) >= 1,
    "first_mock": lambda f: f.totals.get("mocks_completed", 0) >= 1,
    "b1_writing_target": lambda f: f.best_writing_percent.get("B1", 0) >= WRITING_TARGET_PERCENT,
    "streak_7": lambda f: f.longest_streak >= 7,
    "streak_30": lambda f: f.longest_streak >= 30,
    "goal_days_30": lambda f: f.goal_days >= 30,
}

MILESTONES = [
    Milestone("first_lesson", "First lesson", "You completed your first lesson."),
    Milestone("unit_test_passed", "Unit test passed", "You passed a chapter's unit test."),
    Milestone("reviews_500", "500 reviews", "You reviewed 500 vocabulary cards."),
    Milestone(
        "nouns_100",
        "100 nouns mastered",
        "You know the article of 100 nouns well enough to review them only every few weeks.",
    ),
    Milestone("first_text", "First text", "You wrote your first text and got feedback."),
    Milestone("first_rewrite", "Text improved", "You rewrote a text using its feedback."),
    Milestone("first_speaking_task", "First spoken answer", "You answered a speaking task aloud."),
    Milestone("first_mock", "First mock exam", "You finished your first timed mock exam."),
    Milestone(
        "b1_writing_target",
        "B1 writing at the pass mark",
        "A B1 text of yours reached the practice pass mark (60%).",
    ),
    Milestone("streak_7", "7-day streak", "You met your daily goal 7 days in a row."),
    Milestone("streak_30", "30-day streak", "You met your daily goal 30 days in a row."),
    Milestone("goal_days_30", "30 goal days", "You met your daily goal on 30 days."),
]
