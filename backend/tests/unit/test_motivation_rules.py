"""Motivation rules (docs/MOTIVATION.md): minutes, XP caps, streaks and freezes, milestones,
quiet hours, and the PRD's scripted 60-day simulation across time zones and offline gaps."""

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest

from deutschai.modules.engagement import rules
from deutschai.modules.engagement.push import in_quiet_hours
from deutschai.platform.activity import merge


def day(d: date, minutes: int, goal: int = 15) -> rules.Day:
    return rules.Day(d, minutes, 0, goal)


def days(start: date, pattern: str, goal: int = 15) -> dict[date, rules.Day]:
    """``pattern``: one letter a day from ``start``: M met the goal, m some practice below the
    goal, - nothing."""
    out = {}
    for i, c in enumerate(pattern):
        d = start + timedelta(days=i)
        if c == "M":
            out[d] = day(d, goal, goal)
        elif c == "m":
            out[d] = day(d, goal - 1, goal)
    return out


# --- minutes and XP ---------------------------------------------------------------------------


def test_minutes_come_from_completed_work() -> None:
    assert rules.minutes({"lessons_completed": 1, "questions_answered": 4}) == 5
    assert rules.minutes({"cards_reviewed": 40}) == 10
    assert rules.minutes({"exam_seconds": 45 * 60}) == 45
    assert rules.minutes({"listening_seconds": 90}) == 1
    assert rules.minutes({"unknown": 100}) == 0
    assert rules.minutes({"exam_seconds": 24 * 3600}) == rules.MAX_MINUTES_A_DAY


def test_xp_favours_producing_german_and_caps_easy_work() -> None:
    reviews = rules.xp({"cards_reviewed": 500})
    text = rules.xp({"texts_written": 1, "texts_rewritten": 1})
    assert reviews == 60  # capped
    assert text == 50
    assert rules.xp({"mock_parts": 1}) > rules.xp({"cards_reviewed": 30})
    # Recognition work shares one daily cap; production adds on top.
    assert rules.xp({"cards_reviewed": 50, "questions_answered": 50, "speaking_tasks": 1}) == 80
    assert rules.xp({"tutor_messages": 100}) == 30
    assert rules.xp({"listening_seconds": 3 * 3600}) == 20


# --- streaks ----------------------------------------------------------------------------------

START = date(2026, 3, 2)


def test_a_streak_counts_days_with_the_goal_met() -> None:
    s = rules.streak(days(START, "MMMM"), START + timedelta(days=3))
    assert (s.current, s.longest, s.status) == (4, 4, "done_today")


def test_today_counts_only_once_its_goal_is_met() -> None:
    history = days(START, "MMMm")
    s = rules.streak(history, START + timedelta(days=3))
    assert (s.current, s.status, s.today_done) == (3, "keep_going", False)


def test_a_missed_day_uses_a_free_freeze_and_the_streak_goes_on() -> None:
    s = rules.streak(days(START, "MMM-MM"), START + timedelta(days=5))
    assert s.current == 5  # the frozen day keeps the streak but doesn't add to it
    assert s.frozen_days == [START + timedelta(days=3)]
    assert (s.freezes_left, s.freezes_per_month) == (1, 2)


def test_practice_below_the_goal_is_a_missed_day_too() -> None:
    s = rules.streak(days(START, "MMmM"), START + timedelta(days=3))
    assert (s.current, len(s.frozen_days)) == (3, 1)


def test_without_freezes_left_the_streak_starts_again_neutrally() -> None:
    s = rules.streak(days(START, "MM-M-M-"), START + timedelta(days=7))
    assert s.current == 0
    assert s.longest == 4
    assert s.status == "restart"
    s = rules.streak(days(START, "MM-M-M-M"), START + timedelta(days=7))
    assert (s.current, s.status) == (1, "done_today")


def test_freezes_come_back_each_month() -> None:
    end_of_march = date(2026, 3, 27)
    # Two freezes used in March, then a gap on 4 April is covered by April's allowance.
    s = rules.streak(days(end_of_march, "M-M-MMMM-M"), end_of_march + timedelta(days=9))
    assert s.frozen_days == [date(2026, 3, 28), date(2026, 3, 30), date(2026, 4, 4)]
    assert s.current == 7
    assert s.freezes_left == 1  # April: one used


def test_no_freeze_is_spent_before_a_streak_exists() -> None:
    s = rules.streak(days(START, "--MM"), START + timedelta(days=3))
    assert (s.current, s.frozen_days) == (2, [])


def test_freezes_can_be_set_to_zero() -> None:
    s = rules.streak(days(START, "MM-M"), START + timedelta(days=3), freezes_per_month=0)
    assert (s.current, s.longest) == (1, 2)


def test_a_new_learner_has_no_streak_yet() -> None:
    s = rules.streak({}, START)
    assert (s.current, s.longest, s.status) == (0, 0, "new")


# --- milestones -------------------------------------------------------------------------------


def facts(**totals: float) -> rules.Facts:
    return rules.Facts(
        totals=dict(totals),
        longest_streak=0,
        goal_days=0,
        mastered_nouns=0,
        best_writing_percent={},
    )


def test_milestones_are_reached_by_real_learning() -> None:
    reached = {m.code for m in rules.MILESTONES if m.reached(facts(lessons_completed=1))}
    assert reached == {"first_lesson"}
    f = rules.Facts(
        totals={"mocks_completed": 1, "texts_rewritten": 1},
        longest_streak=7,
        goal_days=30,
        mastered_nouns=100,
        best_writing_percent={"B1": 60.0, "A2": 90.0},
    )
    reached = {m.code for m in rules.MILESTONES if m.reached(f)}
    assert reached == {
        "first_mock",
        "first_rewrite",
        "streak_7",
        "goal_days_30",
        "nouns_100",
        "b1_writing_target",
    }
    assert set(rules.RULES) == {m.code for m in rules.MILESTONES}


# --- quiet hours ------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("now", "quiet"),
    [
        (time(21, 59), False),
        (time(22, 0), True),
        (time(2, 30), True),
        (time(6, 59), True),
        (time(7, 0), False),
        (time(19, 0), False),
    ],
)
def test_quiet_hours_run_past_midnight(now: time, quiet: bool) -> None:
    assert in_quiet_hours(now, time(22, 0), time(7, 0)) is quiet


def test_quiet_hours_within_a_day_and_switched_off() -> None:
    assert in_quiet_hours(time(13, 30), time(13, 0), time(14, 0))
    assert not in_quiet_hours(time(14, 0), time(13, 0), time(14, 0))
    assert not in_quiet_hours(time(3, 0), time(0, 0), time(0, 0))


# --- the PRD's 60-day simulation (GAM-NFR-02) --------------------------------------------------


def local_counts(
    events: list[tuple[datetime, str, float]], tz: str
) -> dict[date, dict[str, float]]:
    """What the server's grouping by local date gives for timestamped work."""
    zone = ZoneInfo(tz)
    parts = [{at.astimezone(zone).date(): {name: n}} for at, name, n in events]
    return merge(*parts)


def simulate(tz: str, offline_gaps: set[int]) -> list[tuple[int, int, str]]:
    """60 days of a learner with a 15-minute goal who practises at 21:30 local time (late, so a
    wrong time zone would move days), skips days 10, 25, 26, 27 and 45, and studies offline on
    the days in ``offline_gaps``, which are uploaded three days late. Returns (day, current,
    status) as seen each evening after that day's practice was uploaded."""
    zone = ZoneInfo(tz)
    first = date(2026, 3, 1)
    skipped = {10, 25, 26, 27, 45}
    events: list[tuple[datetime, str, float]] = []
    uploaded: dict[int, list[tuple[datetime, str, float]]] = {}
    seen = []
    for n in range(60):
        d = first + timedelta(days=n)
        if n not in skipped:
            at = datetime.combine(d, time(21, 30), zone).astimezone(UTC)
            work = [(at, "lessons_completed", 1), (at, "questions_answered", 24)]  # 15 minutes
            arrives = n + 3 if n in offline_gaps else n
            uploaded.setdefault(arrives, []).extend(work)
        events.extend(uploaded.pop(n, []))
        counts = local_counts(events, tz)
        today = d
        built = {k: rules.Day(k, rules.minutes(c), rules.xp(c), 15) for k, c in counts.items()}
        s = rules.streak(built, today)
        seen.append((n, s.current, s.status))
    return seen


@pytest.mark.parametrize("tz", ["Asia/Kolkata", "America/New_York", "Pacific/Auckland", "UTC"])
def test_sixty_days_across_time_zones_and_offline_gaps(tz: str) -> None:
    online = simulate(tz, offline_gaps=set())
    by_day = {n: (current, status) for n, current, status in online}
    assert by_day[9] == (10, "done_today")
    assert by_day[10] == (10, "keep_going")  # day 10 skipped: not missed until it ends
    assert by_day[11] == (11, "done_today")  # day 10 frozen (1st March freeze)
    # Days 25 to 27 skipped in March: one freeze left covers 25, then the streak starts again.
    assert by_day[27][1] == "restart"
    assert by_day[28] == (1, "done_today")
    # Day 45 (15 April) is covered by April's freezes.
    assert by_day[46] == (18, "done_today")
    assert by_day[59] == (31, "done_today")
    # New York changes to summer time on 8 March (day 7): 21:30 stays on the same local day.
    # Offline work that arrives three days late changes the evenings before it arrives, but
    # once uploaded the result is exactly the same as if it had come at once.
    late = {n: (current, status) for n, current, status in simulate(tz, offline_gaps={30, 31})}
    assert late[59] == by_day[59]
    assert late[30] != by_day[30]  # not yet uploaded that evening
    assert late[33] != by_day[33]  # day 31 still on the phone (an April freeze covers it)
    assert late[34] == by_day[34]  # everything uploaded: same as online
