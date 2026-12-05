"""Motivation rules (PRD M12, docs/MOTIVATION.md): practice minutes, XP, streaks, milestones.

Everything here is a pure function of the learner's daily activity counts, so results are the
same however late offline work arrives: a day synced later simply gains its credit, and the
streak is worked out again. Nothing is bought, and nothing is lost for good by one busy day.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, timedelta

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


def xp(counts: dict[str, float]) -> int:
    capped = {name for names, _ in XP_CAPS.values() for name in names}
    total = sum(XP.get(k, 0) * v for k, v in counts.items() if k not in capped)
    for names, cap in XP_CAPS.values():
        total += min(cap, sum(XP.get(k, 0) * counts.get(k, 0) for k in names))
    return int(total + 1e-9)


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
