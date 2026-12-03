"""Spaced repetition: when to show a word again.

A deterministic variant of SM-2 (the algorithm behind most flashcard apps), so schedules can
be tested exactly and explained to learners:

- **Again** (forgot): the card comes back in 10 minutes, its streak resets, and its ease drops
  by 0.20. A forgotten card that had been learned counts as a lapse.
- A card with no streak (new, or relearning after "Again"): **Hard** or **Good** schedules it
  for tomorrow, **Easy** for 4 days.
- A card with a streak grows from its current interval (at least one day):
  **Hard** times 1.2 and ease -0.15, **Good** times ease, **Easy** times ease times 1.3
  and ease +0.15.
  "Good" and "Easy" always add at least one day.
- Intervals of a day or more are whole days (rounded up) and never exceed 365 days.
  Ease stays between 1.30 and 5.00 (stored as permille: 1300 to 5000).
"""

import math
from dataclasses import dataclass, replace
from datetime import datetime, timedelta

from deutschai.modules.learning.models import Rating

MINUTE = 1
DAY = 24 * 60 * MINUTE
RELEARN_MINUTES = 10
MAX_INTERVAL = 365 * DAY
EASE_MIN, EASE_MAX, EASE_START = 1300, 5000, 2500


@dataclass(frozen=True)
class CardState:
    interval_minutes: int = 0
    ease_permille: int = EASE_START
    repetitions: int = 0
    lapses: int = 0


@dataclass(frozen=True)
class Scheduled:
    state: CardState
    due_at: datetime


def _whole_days(minutes: float) -> int:
    return min(MAX_INTERVAL, math.ceil(minutes / DAY) * DAY)


def _ease(value: int) -> int:
    return max(EASE_MIN, min(EASE_MAX, value))


def schedule(state: CardState, rating: Rating, now: datetime) -> Scheduled:
    """The card's next state and due time after a review at ``now``."""
    if rating is Rating.AGAIN:
        next_state = replace(
            state,
            interval_minutes=RELEARN_MINUTES,
            ease_permille=_ease(state.ease_permille - 200),
            repetitions=0,
            lapses=state.lapses + (1 if state.repetitions > 0 else 0),
        )
        return Scheduled(next_state, now + timedelta(minutes=RELEARN_MINUTES))

    ease = state.ease_permille
    if state.repetitions == 0:
        interval = {Rating.HARD: DAY, Rating.GOOD: DAY, Rating.EASY: 4 * DAY}[rating]
    else:
        base = max(state.interval_minutes, DAY)
        if rating is Rating.HARD:
            interval = _whole_days(base * 1.2)
            ease = _ease(ease - 150)
        elif rating is Rating.GOOD:
            interval = max(_whole_days(base * ease / 1000), min(MAX_INTERVAL, base + DAY))
        else:
            interval = max(_whole_days(base * ease / 1000 * 1.3), min(MAX_INTERVAL, base + DAY))
            ease = _ease(ease + 150)
    next_state = replace(
        state,
        interval_minutes=min(interval, MAX_INTERVAL),
        ease_permille=ease,
        repetitions=state.repetitions + 1,
    )
    return Scheduled(next_state, now + timedelta(minutes=next_state.interval_minutes))
