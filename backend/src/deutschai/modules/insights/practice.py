"""Choosing the questions of a practice session.

Practice uses only automatically scored questions from exercises the learner has already
submitted, so it never shows the answers of a graded exercise before the learner has taken
it. Two ways of choosing are compared by the practice experiment (experiment.py):

- personalised: questions on the learner's two weakest grammar topics first, then questions
  they got wrong before, then the rest. Concentrating matters: spread over every topic that
  is not yet secure, practice ends up nearly as evenly spread as random practice (found with
  the simulation in deutschai.evals.practice_simulation);
- general: a random choice from the same pool (the comparison practice).
"""

import random
import uuid
from collections import defaultdict
from collections.abc import Hashable, Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from deutschai.modules.insights.model import Mastery

SESSION_SIZE = 8
WEAK_TOPIC_SHARE = 6  # of SESSION_SIZE, at most, from weak topics
WEAK_TOPICS = 2  # practice concentrates on this many of the weakest topics
MISTAKE_SHARE = 2  # questions answered wrong before


@dataclass(frozen=True)
class Candidate:
    question_id: uuid.UUID
    grammar_topic_id: uuid.UUID | None


@dataclass(frozen=True)
class Pick:
    question_id: uuid.UUID
    grammar_topic_id: uuid.UUID | None
    reason: str


def _pct(value: float) -> str:
    return f"{round(value * 100)}%"


def personalised(
    pool: Sequence[Candidate],
    topic_mastery: Mapping[Hashable, Mastery],
    topic_titles: Mapping[uuid.UUID, str],
    wrong_before: Mapping[uuid.UUID, datetime],
    rng: random.Random,
    *,
    size: int = SESSION_SIZE,
    focus_topic_id: uuid.UUID | None = None,
) -> list[Pick]:
    """Weak topics first (lowest estimate), then earlier mistakes, then anything else."""
    by_topic: dict[uuid.UUID | None, list[Candidate]] = defaultdict(list)
    for c in pool:
        by_topic[c.grammar_topic_id].append(c)
    for items in by_topic.values():
        rng.shuffle(items)
        # Questions answered wrong before come first within a topic.
        items.sort(key=lambda c: c.question_id not in wrong_before)

    chosen: list[Pick] = []
    used: set[uuid.UUID] = set()

    def take(candidate: Candidate, reason: str) -> None:
        chosen.append(Pick(candidate.question_id, candidate.grammar_topic_id, reason))
        used.add(candidate.question_id)

    if focus_topic_id is not None:
        title = topic_titles.get(focus_topic_id, "this topic")
        for c in by_topic.get(focus_topic_id, [])[:size]:
            take(c, f"You chose to practise {title}.")
        return chosen

    weak = weakest(topic_mastery.values(), available=set(by_topic))
    # Round-robin over the weak topics, weakest first, up to the weak-topic share.
    queues = [(m, list(by_topic[m.key])) for m in weak]  # type: ignore[index]
    while len(chosen) < min(WEAK_TOPIC_SHARE, size) and any(q for _, q in queues):
        for m, queue in queues:
            if queue and len(chosen) < min(WEAK_TOPIC_SHARE, size):
                title = topic_titles.get(m.key, "this topic")  # type: ignore[call-overload]
                take(
                    queue.pop(0),
                    f"Your estimated mastery of {title} is {_pct(m.estimate)} "
                    f"({m.correct} of {m.answers} right).",
                )

    mistakes = [c for c in pool if c.question_id in wrong_before and c.question_id not in used]
    mistakes.sort(key=lambda c: wrong_before[c.question_id], reverse=True)
    for c in mistakes[:MISTAKE_SHARE]:
        if len(chosen) >= size:
            break
        take(c, f"You got this wrong on {wrong_before[c.question_id]:%d %B}.")

    rest = [c for c in pool if c.question_id not in used]
    rng.shuffle(rest)
    for c in rest:
        if len(chosen) >= size:
            break
        take(c, "Mixed in from exercises you have done, to keep earlier topics fresh.")
    return chosen


def weakest(
    masteries: Iterable[Mastery], *, available: set[Any] | None = None, limit: int = WEAK_TOPICS
) -> list[Mastery]:
    """The weakest topics with enough evidence: those that need work first, then those still
    developing, lowest estimate first, at most ``limit``."""
    candidates = [
        m
        for m in masteries
        if m.status in ("needs_work", "developing") and (available is None or m.key in available)
    ]
    candidates.sort(key=lambda m: (m.status != "needs_work", m.estimate))
    return candidates[:limit]


def general(
    pool: Sequence[Candidate], rng: random.Random, *, size: int = SESSION_SIZE
) -> list[Pick]:
    picked = list(pool)
    rng.shuffle(picked)
    return [
        Pick(c.question_id, c.grammar_topic_id, "A random question from exercises you have done.")
        for c in picked[:size]
    ]
