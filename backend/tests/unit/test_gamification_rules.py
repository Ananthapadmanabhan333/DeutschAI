"""Gamification rules (animation stage 10): XP by source, levels, quests, the leaderboard's
daily cap, pseudonyms and rewards, plus the views built from them. All pure: the database
parts are covered in tests/integration/test_gamification_api.py."""

import random
from datetime import date, timedelta

import pytest

from deutschai.modules.engagement import rules
from deutschai.modules.engagement.gamification import Gamification, quest_input
from deutschai.modules.engagement.motivation import Snapshot
from deutschai.platform.activity import DayCounts

TODAY = date(2026, 12, 6)  # a Sunday


def snapshot(counts: DayCounts, goal: int = 15) -> Snapshot:
    days = {
        d: rules.Day(d, rules.minutes(c), rules.xp(c), goal)
        for d, c in counts.items()
        if d <= TODAY
    }
    return Snapshot(TODAY, "UTC", goal, days, rules.streak(days, TODAY), counts)


# --- XP by source -----------------------------------------------------------------------------


def test_every_xp_count_belongs_to_exactly_one_source() -> None:
    seen: list[str] = [name for names in rules.XP_SOURCES.values() for name in names]
    assert sorted(seen) == sorted(rules.XP)
    assert len(seen) == len(set(seen))


@pytest.mark.parametrize(
    "counts",
    [
        {"cards_reviewed": 500, "questions_answered": 10, "texts_written": 1},
        {"listening_seconds": 1234, "tutor_messages": 40, "mock_parts": 2},
        {"lessons_completed": 3, "exercises_passed": 4, "mistakes_resolved": 7},
    ],
)
def test_a_days_sources_add_up_to_its_xp(counts: dict[str, float]) -> None:
    assert sum(rules.xp_by_source(counts).values()) == rules.xp(counts)


def test_capped_groups_stay_capped_by_source() -> None:
    sources = rules.xp_by_source({"cards_reviewed": 500, "tutor_messages": 100})
    assert sources == {"recognition": 60, "tutor": 30}
    assert rules.xp_by_source({}) == {}


# --- levels -----------------------------------------------------------------------------------


def test_levels_follow_the_curve() -> None:
    assert [rules.level_floor(n) for n in range(1, 6)] == [0, 50, 200, 450, 800]
    assert rules.level_for(0).level == 1
    assert rules.level_for(49).level == 1
    assert rules.level_for(50).level == 2
    assert rules.level_for(4049).level == 9
    assert rules.level_for(4050).level == 10
    level = rules.level_for(300)
    assert (level.level, level.floor, level.next_floor) == (3, 200, 450)
    assert level.progress(300) == pytest.approx(0.4)


def test_every_total_lands_inside_its_level() -> None:
    for total in range(0, 30_000, 37):
        level = rules.level_for(total)
        assert level.floor <= total < level.next_floor


# --- quests -----------------------------------------------------------------------------------


def test_quest_periods_have_stable_keys() -> None:
    assert rules.period_key("daily", TODAY) == "2026-12-06"
    assert rules.period_key("weekly", TODAY) == "2026-W49"
    assert rules.period_key("weekly", date(2026, 11, 30)) == "2026-W49"  # Monday, same week
    assert rules.period_key("weekly", date(2026, 12, 7)) == "2026-W50"
    week = rules.period_days("weekly", TODAY)
    assert week[0] == date(2026, 11, 30)
    assert week[-1] == TODAY


def test_daily_quests_count_today_only() -> None:
    snap = snapshot(
        {TODAY: {"cards_reviewed": 31}, TODAY - timedelta(days=1): {"lessons_completed": 2}}
    )
    reviews = rules.QUESTS_BY_CODE["daily_reviews"]
    lesson = rules.QUESTS_BY_CODE["daily_lesson"]
    today = quest_input(snap, "daily", TODAY)
    assert reviews.done(today)
    assert reviews.progress(today) == 30
    assert not lesson.done(today)
    assert lesson.done(quest_input(snap, "daily", TODAY - timedelta(days=1)))


def test_weekly_quests_add_up_the_week_and_its_goal_days() -> None:
    monday = date(2026, 11, 30)
    counts = {monday + timedelta(days=i): {"lessons_completed": 2.0} for i in range(5)}
    snap = snapshot(counts, goal=5)  # 2 lessons = 6 minutes: every one a goal day
    week = quest_input(snap, "weekly", TODAY)
    assert week.counts["lessons_completed"] == 10
    assert week.goal_days == 5
    assert rules.QUESTS_BY_CODE["weekly_lessons"].done(week)
    assert rules.QUESTS_BY_CODE["weekly_goal_days"].done(week)
    assert not rules.QUESTS_BY_CODE["weekly_text"].done(week)


def test_every_quest_has_a_rule_and_a_sensible_bonus() -> None:
    assert set(rules.QUESTS_BY_CODE) == set(rules.QUEST_METRICS)
    for quest in rules.QUESTS:
        assert quest.period in {"daily", "weekly"}
        assert 1 <= quest.xp <= 200
        assert quest.target >= 1


# --- the ledger and the views -----------------------------------------------------------------


def test_the_ledger_is_derived_by_day_and_source_with_quest_bonuses() -> None:
    yesterday = TODAY - timedelta(days=1)
    snap = snapshot(
        {
            TODAY: {"cards_reviewed": 100, "texts_written": 1},
            yesterday: {"lessons_completed": 1},
            TODAY + timedelta(days=1): {"lessons_completed": 9},  # a clock ahead: ignored
        }
    )
    ledger = Gamification._derive(snap, {TODAY: 35})
    assert ledger == {
        TODAY: {"recognition": 60, "writing": 30, "quests": 35},
        yesterday: {"lessons": 10},
    }
    view = Gamification.xp_view(snap, ledger)
    assert view.xp_total == 135
    assert view.xp_today == 125
    assert view.level.level == 2
    assert len(view.days) == 30
    assert view.days[-1].date == TODAY
    assert view.days[0].xp == 0
    assert view.days[-1].sources == {"recognition": 60, "writing": 30, "quests": 35}


def test_rewards_unlock_by_level_only() -> None:
    snap = snapshot({})
    locked = Gamification.xp_view(snap, {})
    assert not any(r.unlocked for r in locked.rewards)
    high = Gamification.xp_view(snap, {TODAY: {"lessons": rules.level_floor(10)}})
    unlocked = {r.code for r in high.rewards if r.unlocked}
    assert unlocked == {"frame_bronze", "theme_dusk", "frame_silver"}


# --- leaderboard ------------------------------------------------------------------------------


def test_the_weekly_score_caps_each_day() -> None:
    assert rules.week_points({TODAY: 1000, TODAY - timedelta(days=1): 120}) == 420
    assert rules.week_points({}) == 0


def test_pseudonyms_decline_the_adjective_for_the_nouns_gender() -> None:
    assert rules.alias("mutig", "die", "Eule", 27) == "Mutige Eule 27"
    assert rules.alias("tapfer", "der", "Fuchs", 3) == "Tapferer Fuchs 3"
    assert rules.alias("klug", "das", "Reh", 5) == "Kluges Reh 5"
    generated = rules.random_alias(random.Random(7).choice)  # noqa: S311 - seeded for the test
    adjective, noun, number = generated.split(" ")
    assert noun in {n for _, n in rules.ALIAS_NOUNS}
    assert 1 <= int(number) <= 99
    assert len(generated) <= 40  # fits the column
    longest = max(len(a) for a in rules.ALIAS_ADJECTIVES) + 2
    assert len(adjective) <= longest
