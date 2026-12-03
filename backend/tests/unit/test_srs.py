from datetime import UTC, datetime, timedelta

import pytest

from deutschai.modules.learning.models import Rating
from deutschai.modules.learning.srs import DAY, MAX_INTERVAL, RELEARN_MINUTES, CardState, schedule

NOW = datetime(2026, 12, 4, 9, 0, tzinfo=UTC)


def run(*ratings: Rating, state: CardState | None = None) -> CardState:
    current = state or CardState()
    for rating in ratings:
        current = schedule(current, rating, NOW).state
    return current


@pytest.mark.parametrize(
    ("rating", "days"),
    [(Rating.HARD, 1), (Rating.GOOD, 1), (Rating.EASY, 4)],
)
def test_new_cards_graduate_to_days(rating: Rating, days: int) -> None:
    result = schedule(CardState(), rating, NOW)
    assert result.state.interval_minutes == days * DAY
    assert result.due_at == NOW + timedelta(days=days)
    assert result.state.repetitions == 1


def test_again_brings_a_card_back_in_ten_minutes_without_a_lapse_when_new() -> None:
    result = schedule(CardState(), Rating.AGAIN, NOW)
    assert result.due_at == NOW + timedelta(minutes=RELEARN_MINUTES)
    assert result.state.repetitions == 0
    assert result.state.lapses == 0
    assert result.state.ease_permille == 2300


def test_good_reviews_grow_by_the_ease_factor() -> None:
    # 1 day, then 1 x 2.5 = 2.5 -> 3 days, then 3 x 2.5 = 7.5 -> 8 days, then 20 days.
    intervals = []
    state = CardState()
    for _ in range(4):
        state = schedule(state, Rating.GOOD, NOW).state
        intervals.append(state.interval_minutes // DAY)
    assert intervals == [1, 3, 8, 20]
    assert state.ease_permille == 2500


def test_forgetting_a_learned_card_is_a_lapse_and_restarts_it() -> None:
    learned = run(Rating.GOOD, Rating.GOOD, Rating.GOOD)
    assert learned.interval_minutes == 8 * DAY
    forgotten = schedule(learned, Rating.AGAIN, NOW).state
    assert (forgotten.repetitions, forgotten.lapses) == (0, 1)
    assert forgotten.interval_minutes == RELEARN_MINUTES
    assert forgotten.ease_permille == 2300
    relearned = schedule(forgotten, Rating.GOOD, NOW).state
    assert relearned.interval_minutes == DAY


def test_hard_grows_slowly_and_lowers_ease() -> None:
    state = run(Rating.GOOD, Rating.GOOD)  # 3 days
    hard = schedule(state, Rating.HARD, NOW).state
    assert hard.interval_minutes == 4 * DAY  # 3 x 1.2 = 3.6 -> 4
    assert hard.ease_permille == 2350


def test_easy_grows_faster_and_raises_ease() -> None:
    state = run(Rating.GOOD)  # 1 day
    easy = schedule(state, Rating.EASY, NOW).state
    assert easy.interval_minutes == 4 * DAY  # 1 x 2.5 x 1.3 = 3.25 -> 4
    assert easy.ease_permille == 2650


def test_ease_has_a_floor_and_good_always_adds_a_day() -> None:
    state = run(*[Rating.AGAIN] * 10)
    assert state.ease_permille == 1300
    state = run(Rating.GOOD, Rating.GOOD, state=state)
    # 1 day x 1.3 = 1.3 -> 2 days: never less than the previous interval plus one day.
    assert state.interval_minutes == 2 * DAY


def test_intervals_never_exceed_a_year() -> None:
    state = run(*[Rating.EASY] * 15)
    assert state.interval_minutes == MAX_INTERVAL
    assert schedule(state, Rating.GOOD, NOW).state.interval_minutes == MAX_INTERVAL
