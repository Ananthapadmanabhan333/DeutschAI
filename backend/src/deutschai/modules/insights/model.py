"""The learner model: pure functions over checked evidence, so every number can be tested and
explained. No AI output is used here; tutor observations are reported separately by the
service and never change these estimates.

Mastery of a skill (a grammar topic, or an error category) is a recency-weighted Beta
estimate. Each scored answer counts with weight 0.5^(age / 30 days); the estimate is
(1 + weighted correct) / (2 + weighted answers), so it starts at 50% with no evidence and
moves towards the learner's recent accuracy as evidence grows. Fewer than three answers are
reported as "not enough evidence", never as a level.
"""

import math
import uuid
from collections import defaultdict
from collections.abc import Hashable, Iterable, Sequence
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Literal

from deutschai.platform.types import CefrLevel

HALF_LIFE_DAYS = 30.0
MIN_ANSWERS = 3  # below this, no mastery level is claimed
NEEDS_WORK_BELOW = 0.60
SECURE_FROM = 0.85
SECURE_MIN_ANSWERS = 5
TREND_DAYS = 14
LEVELS = list(CefrLevel)

Status = Literal["not_enough_evidence", "needs_work", "developing", "secure"]
Confidence = Literal["low", "medium", "high"]


@dataclass(frozen=True)
class Observation:
    """One scored answer: what it practised, whether it was right, and when."""

    key: Hashable  # a grammar topic ID or an error category
    correct: bool
    at: datetime
    source: Literal["exercise", "practice"]


@dataclass(frozen=True)
class Mastery:
    key: Hashable
    answers: int
    correct: int
    estimate: float  # 0..1
    confidence: Confidence
    status: Status
    trend: float | None  # change in estimate over the last TREND_DAYS, if there was evidence
    last_practised: datetime
    recent: tuple[bool, ...]  # the latest answers, newest first, at most five

    @property
    def explanation(self) -> str:
        if self.status == "not_enough_evidence":
            return f"Only {self.answers} answered so far; a few more are needed for an estimate."
        return (
            f"{self.correct} of {self.answers} answers right; recent answers count more, "
            f"so the estimate is {round(self.estimate * 100)}%."
        )


def weight(age: timedelta) -> float:
    days = max(age.total_seconds(), 0) / 86_400
    return float(0.5 ** (days / HALF_LIFE_DAYS))


def estimate(observations: Iterable[Observation], now: datetime) -> tuple[float, float]:
    """(estimate, effective number of answers)."""
    total = hits = 0.0
    for o in observations:
        w = weight(now - o.at)
        total += w
        hits += w * o.correct
    return (1 + hits) / (2 + total), total


def _confidence(effective: float) -> Confidence:
    if effective < 3:
        return "low"
    if effective < 8:
        return "medium"
    return "high"


def _status(answers: int, value: float) -> Status:
    if answers < MIN_ANSWERS:
        return "not_enough_evidence"
    if value < NEEDS_WORK_BELOW:
        return "needs_work"
    if value >= SECURE_FROM and answers >= SECURE_MIN_ANSWERS:
        return "secure"
    return "developing"


def mastery(observations: Sequence[Observation], now: datetime) -> list[Mastery]:
    """Mastery per key, weakest first among those with enough evidence."""
    by_key: dict[Hashable, list[Observation]] = defaultdict(list)
    for o in observations:
        if o.at <= now:
            by_key[o.key].append(o)
    results = []
    for key, items in by_key.items():
        items.sort(key=lambda o: o.at)
        value, effective = estimate(items, now)
        before = now - timedelta(days=TREND_DAYS)
        earlier = [o for o in items if o.at <= before]
        trend = None
        if len(earlier) >= MIN_ANSWERS:
            trend = value - estimate(earlier, before)[0]
        answers = len(items)
        results.append(
            Mastery(
                key=key,
                answers=answers,
                correct=sum(o.correct for o in items),
                estimate=value,
                confidence=_confidence(effective),
                status=_status(answers, value),
                trend=trend,
                last_practised=items[-1].at,
                recent=tuple(o.correct for o in reversed(items[-5:])),
            )
        )
    order = {"needs_work": 0, "developing": 1, "secure": 2, "not_enough_evidence": 3}
    return sorted(results, key=lambda m: (order[m.status], m.estimate))


def accuracy(observations: Iterable[Observation]) -> tuple[int, int]:
    items = list(observations)
    return sum(o.correct for o in items), len(items)


# --- words -------------------------------------------------------------------------------------

WordStatus = Literal["new", "weak", "learning", "strong"]


@dataclass(frozen=True)
class WordStrength:
    vocabulary_item_id: uuid.UUID
    status: WordStatus
    reason: str
    lapses: int
    due_at: datetime


def word_strength(
    vocabulary_item_id: uuid.UUID,
    cards: Sequence[tuple[int, int, int, int, datetime, datetime | None, Sequence[str]]],
) -> WordStrength:
    """One word, from its review cards (meaning and article):
    (repetitions, lapses, ease_permille, interval_minutes, due_at, last_reviewed_at, ratings
    newest first). The weakest card decides."""
    lapses = sum(c[1] for c in cards)
    due = min(c[4] for c in cards)
    if all(c[5] is None for c in cards):
        return WordStrength(vocabulary_item_id, "new", "Not reviewed yet.", 0, due)
    reviewed = [c for c in cards if c[5] is not None]
    forgot_last = [c for c in reviewed if c[6] and c[6][0] == "again"]
    if lapses >= 2:
        reason = f"Forgotten {lapses} times after learning it."
        return WordStrength(vocabulary_item_id, "weak", reason, lapses, due)
    if forgot_last:
        reason = "Forgotten at the last review."
        return WordStrength(vocabulary_item_id, "weak", reason, lapses, due)
    if any(c[2] <= 1700 for c in reviewed):
        reason = "Often rated hard, so it comes back sooner."
        return WordStrength(vocabulary_item_id, "weak", reason, lapses, due)
    if all(c[3] >= 21 * 24 * 60 for c in cards):
        return WordStrength(
            vocabulary_item_id, "strong", "Remembered for three weeks or more.", lapses, due
        )
    return WordStrength(vocabulary_item_id, "learning", "Still being learned.", lapses, due)


# --- progress forecast -------------------------------------------------------------------------


@dataclass(frozen=True)
class Forecast:
    status: Literal["done", "not_enough_activity", "forecast"]
    target_level: CefrLevel
    remaining_lessons: int
    lessons_per_week: float | None = None
    expected_date: date | None = None
    earliest_date: date | None = None
    latest_date: date | None = None
    exam_date: date | None = None
    on_track_for_exam: bool | None = None
    needed_per_week: float | None = None
    explanation: str = ""
    # Levels in the learner's range that have no published lessons yet (not counted).
    levels_without_lessons: tuple[CefrLevel, ...] = ()


PACE_WEEKS = 4


def forecast(
    *,
    completed_at: Sequence[datetime],
    remaining_lessons: int,
    target_level: CefrLevel,
    now: datetime,
    exam_date: date | None,
    levels_without_lessons: Sequence[CefrLevel] = (),
) -> Forecast:
    """When the remaining lessons up to the target level will be done at the recent pace.

    The pace is the lessons completed in each of the last four weeks. The expected date uses
    the average; the range uses the best week and the slower of the worst active week and
    half the average. A forecast needs at least two lessons in those four weeks.
    """
    today = now.date()
    missing = tuple(levels_without_lessons)
    gap = (
        f" DeutschAI has no published {' or '.join(level.value for level in missing)} lessons "
        "yet, so they are not counted."
        if missing
        else ""
    )
    if remaining_lessons == 0:
        return Forecast(
            "done",
            target_level,
            0,
            exam_date=exam_date,
            explanation=(
                f"You have completed every published lesson up to {target_level.value}." + gap
            ),
            levels_without_lessons=missing,
        )
    weeks = [0] * PACE_WEEKS
    for done in completed_at:
        age = (now - done).days
        if 0 <= age < 7 * PACE_WEEKS:
            weeks[age // 7] += 1
    total = sum(weeks)
    weeks_to_exam = (exam_date - today).days / 7 if exam_date else None
    needed = (
        round(remaining_lessons / weeks_to_exam, 1) if weeks_to_exam and weeks_to_exam > 0 else None
    )
    if total < 2:
        return Forecast(
            "not_enough_activity",
            target_level,
            remaining_lessons,
            exam_date=exam_date,
            needed_per_week=needed,
            explanation=(
                f"{remaining_lessons} published lessons remain up to {target_level.value}. "
                "Complete a few lessons over the next weeks and a forecast will appear." + gap
            ),
            levels_without_lessons=missing,
        )
    mean = total / PACE_WEEKS
    best = max(weeks)
    active = [w for w in weeks if w > 0]
    slow = max(min(active), mean / 2)

    def after(per_week: float) -> date:
        return today + timedelta(days=math.ceil(7 * remaining_lessons / per_week))

    expected = after(mean)
    on_track = expected <= exam_date if exam_date else None
    explanation = (
        f"You completed {total} lessons in the last {PACE_WEEKS} weeks ({mean:.1f} a week). "
        f"At that pace the {remaining_lessons} remaining lessons up to {target_level.value} "
        f"take until about {expected:%d %B %Y}."
    )
    if exam_date and needed is not None:
        explanation += (
            f" Your exam is on {exam_date:%d %B %Y}: that needs {needed:.1f} lessons a week."
        )
    explanation += gap
    return Forecast(
        "forecast",
        target_level,
        remaining_lessons,
        lessons_per_week=round(mean, 2),
        expected_date=expected,
        earliest_date=after(best),
        latest_date=after(slow),
        exam_date=exam_date,
        on_track_for_exam=on_track,
        needed_per_week=needed,
        explanation=explanation,
        levels_without_lessons=missing,
    )


def levels_between(current: CefrLevel | None, target: CefrLevel | None) -> list[CefrLevel]:
    """The levels a learner still works through: from their level (A1 if unknown) to the
    target (or just their level if no target is set)."""
    start = LEVELS.index(current) if current else 0
    end = LEVELS.index(target) if target else start
    return LEVELS[start : max(start, end) + 1]


# --- recommendations ---------------------------------------------------------------------------

Basis = Literal["checked_results", "your_goals", "ai_observation"]


@dataclass(frozen=True)
class Recommendation:
    kind: str
    title: str
    reason: str
    evidence: tuple[str, ...]
    href: str
    priority: float
    basis: Basis
    action: dict[str, str] = field(default_factory=dict)


def rank(candidates: Iterable[Recommendation], limit: int = 5) -> list[Recommendation]:
    """Highest priority first; one per kind and target."""
    seen: set[tuple[str, str]] = set()
    ranked = []
    for r in sorted(candidates, key=lambda r: -r.priority):
        key = (r.kind, r.href)
        if key in seen:
            continue
        seen.add(key)
        ranked.append(r)
    return ranked[:limit]
