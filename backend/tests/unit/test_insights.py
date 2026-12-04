# ruff: noqa: S311  (seeded randomness for reproducible tests, not security)
"""The learner model, practice selection and the practice experiment, without a database."""

import random
import uuid
from datetime import UTC, date, datetime, timedelta

import pytest

from deutschai.modules.insights import experiment, model, practice
from deutschai.modules.insights.models import Arm
from deutschai.platform.types import CefrLevel

NOW = datetime(2026, 12, 4, 12, tzinfo=UTC)
DATIV, AKK, PERFEKT = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()


def obs(key: object, results: str, days_ago: float = 1) -> list[model.Observation]:
    """'1101' -> four answers, oldest first, all ``days_ago`` days old."""
    at = NOW - timedelta(days=days_ago)
    return [
        model.Observation(key, r == "1", at + timedelta(minutes=i), "exercise")  # type: ignore[arg-type]
        for i, r in enumerate(results)
    ]


# --- mastery ---------------------------------------------------------------------------------


def test_mastery_needs_evidence_and_says_why() -> None:
    [m] = model.mastery(obs(DATIV, "10"), NOW)
    assert m.status == "not_enough_evidence"
    assert m.explanation.startswith("Only 2 answered")


def test_mastery_levels_weakest_first_with_explanations() -> None:
    found = model.mastery(obs(DATIV, "0010100") + obs(AKK, "1111111") + obs(PERFEKT, "1101"), NOW)
    assert [m.key for m in found] == [DATIV, PERFEKT, AKK]
    dativ, perfekt, akk = found
    assert dativ.status == "needs_work"
    assert (dativ.answers, dativ.correct) == (7, 2)
    assert dativ.recent == (False, False, True, False, True)  # newest first
    assert "2 of 7 answers right" in dativ.explanation
    assert perfekt.status == "developing"  # 75% from four answers, below "secure"
    assert akk.status == "secure"
    assert akk.estimate > 0.85


def test_recent_answers_count_more_than_old_ones() -> None:
    improving = obs(DATIV, "0000", days_ago=90) + obs(DATIV, "1111", days_ago=1)
    declining = obs(AKK, "1111", days_ago=90) + obs(AKK, "0000", days_ago=1)
    by_key = {m.key: m for m in model.mastery(improving + declining, NOW)}
    assert by_key[DATIV].estimate > 0.7
    assert by_key[AKK].estimate < 0.3
    # Ninety days ago counts an eighth as much as yesterday (half-life 30 days).
    assert model.weight(timedelta(days=90)) == pytest.approx(0.125)


def test_trend_compares_with_two_weeks_ago() -> None:
    history = obs(DATIV, "000", days_ago=20) + obs(DATIV, "11111", days_ago=2)
    [m] = model.mastery(history, NOW)
    assert m.trend is not None
    assert m.trend > 0.3
    [no_history] = model.mastery(obs(AKK, "1111"), NOW)
    assert no_history.trend is None


def test_future_evidence_is_ignored() -> None:
    assert model.mastery(obs(DATIV, "000", days_ago=-1), NOW) == []


# --- words -----------------------------------------------------------------------------------


def card(
    reps: int = 2,
    lapses: int = 0,
    ease: int = 2500,
    interval_days: float = 3,
    reviewed: bool = True,
    ratings: tuple[str, ...] = ("good",),
) -> tuple[int, int, int, int, datetime, datetime | None, tuple[str, ...]]:
    return (
        reps,
        lapses,
        ease,
        int(interval_days * 1440),
        NOW,
        NOW - timedelta(days=1) if reviewed else None,
        ratings,
    )


@pytest.mark.parametrize(
    ("cards", "status"),
    [
        ([card(reviewed=False, ratings=())], "new"),
        ([card(lapses=2)], "weak"),
        ([card(ratings=("again", "good"))], "weak"),
        ([card(ease=1500)], "weak"),
        ([card(interval_days=30), card(interval_days=25)], "strong"),
        ([card(interval_days=30), card(interval_days=2)], "learning"),
        # The weakest card decides: a strong meaning card with a forgotten article card.
        ([card(interval_days=30), card(ratings=("again",))], "weak"),
    ],
)
def test_word_strength(cards: list[tuple], status: str) -> None:  # type: ignore[type-arg]
    assert model.word_strength(uuid.uuid4(), cards).status == status


# --- forecast --------------------------------------------------------------------------------


def lessons_done(per_week: list[int]) -> list[datetime]:
    """per_week[0] is this week, per_week[3] three weeks ago."""
    done = []
    for week, count in enumerate(per_week):
        done += [NOW - timedelta(days=7 * week + 1, hours=i) for i in range(count)]
    return done


def test_forecast_from_recent_pace_with_a_range_and_exam_check() -> None:
    f = model.forecast(
        completed_at=lessons_done([3, 2, 1, 2]),
        remaining_lessons=16,
        target_level=CefrLevel.A2,
        now=NOW,
        exam_date=date(2027, 1, 15),
    )
    assert f.status == "forecast"
    assert f.lessons_per_week == 2.0
    assert f.expected_date == date(2027, 1, 29)  # 16 lessons at 2 a week: 8 weeks
    assert f.earliest_date is not None
    assert f.latest_date is not None
    assert f.earliest_date < f.expected_date < f.latest_date
    assert f.on_track_for_exam is False
    assert f.needed_per_week == pytest.approx(16 / (42 / 7), abs=0.05)
    assert "2.0 a week" in f.explanation
    assert "needs" in f.explanation


def test_forecast_refuses_to_guess_without_activity_and_knows_when_done() -> None:
    quiet = model.forecast(
        completed_at=lessons_done([1, 0, 0, 0]),
        remaining_lessons=10,
        target_level=CefrLevel.A1,
        now=NOW,
        exam_date=None,
    )
    assert quiet.status == "not_enough_activity"
    assert quiet.expected_date is None
    done = model.forecast(
        completed_at=[], remaining_lessons=0, target_level=CefrLevel.A1, now=NOW, exam_date=None
    )
    assert done.status == "done"


def test_levels_between() -> None:
    assert model.levels_between(None, None) == [CefrLevel.A1]
    assert model.levels_between(CefrLevel.A2, CefrLevel.B1) == [CefrLevel.A2, CefrLevel.B1]
    # A target below the current level means: finish the current level.
    assert model.levels_between(CefrLevel.B1, CefrLevel.A2) == [CefrLevel.B1]


def test_recommendations_rank_by_priority_without_duplicates() -> None:
    def rec(kind: str, priority: float, href: str = "/x") -> model.Recommendation:
        return model.Recommendation(kind, kind, "r", (), href, priority, "checked_results")

    ranked = model.rank([rec("a", 10), rec("b", 90), rec("b", 80), rec("c", 50, "/y")], limit=2)
    assert [r.kind for r in ranked] == ["b", "c"]


# --- practice selection ----------------------------------------------------------------------


def pool(topic: uuid.UUID | None, n: int) -> list[practice.Candidate]:
    return [practice.Candidate(uuid.uuid4(), topic) for _ in range(n)]


def test_personalised_practice_targets_weak_topics_then_mistakes() -> None:
    weak_pool, ok_pool, strong_pool = pool(DATIV, 6), pool(PERFEKT, 6), pool(AKK, 6)
    masteries = {
        m.key: m
        for m in model.mastery(obs(DATIV, "0010") + obs(PERFEKT, "1101") + obs(AKK, "111111"), NOW)
    }
    earlier_mistake = strong_pool[0].question_id
    picks = practice.personalised(
        weak_pool + ok_pool + strong_pool,
        masteries,
        {DATIV: "Dativ", PERFEKT: "Perfekt", AKK: "Akkusativ"},
        {earlier_mistake: NOW - timedelta(days=3)},
        random.Random(1),
    )
    assert len(picks) == practice.SESSION_SIZE
    assert len({p.question_id for p in picks}) == len(picks)
    first_six = [p.grammar_topic_id for p in picks[:6]]
    # Round-robin over weak topics, weakest first: Dativ, Perfekt, Dativ, ...
    assert first_six[:2] == [DATIV, PERFEKT]
    assert first_six.count(DATIV) == 3
    assert "Dativ is 33%" in picks[0].reason
    assert picks[6].question_id == earlier_mistake
    assert "wrong on" in picks[6].reason


def test_focused_and_general_practice() -> None:
    candidates = pool(DATIV, 4) + pool(AKK, 10)
    focused = practice.personalised(
        candidates, {}, {DATIV: "Dativ"}, {}, random.Random(1), focus_topic_id=DATIV
    )
    assert [p.grammar_topic_id for p in focused] == [DATIV] * 4
    assert focused[0].reason == "You chose to practise Dativ."
    general = practice.general(candidates, random.Random(2))
    assert len(general) == practice.SESSION_SIZE
    assert all(p.reason.startswith("A random question") for p in general)


# --- the experiment --------------------------------------------------------------------------


def test_arms_are_stable_and_balanced() -> None:
    user = uuid.uuid4()
    assert experiment.assign_arm(user) == experiment.assign_arm(user)
    arms = [experiment.assign_arm(uuid.uuid4()) for _ in range(4000)]
    share = arms.count(Arm.PERSONALISED) / len(arms)
    assert 0.47 < share < 0.53


def test_outcome_uses_only_graded_answers_on_baseline_weak_topics_in_the_window() -> None:
    start = NOW
    answers = [
        experiment.GradedAnswer(DATIV, True, start + timedelta(days=1)),
        experiment.GradedAnswer(DATIV, False, start + timedelta(days=2)),
        experiment.GradedAnswer(DATIV, True, start + timedelta(days=3)),
        experiment.GradedAnswer(AKK, False, start + timedelta(days=3)),  # not a weak topic
        experiment.GradedAnswer(DATIV, False, start - timedelta(days=1)),  # before assignment
        experiment.GradedAnswer(DATIV, False, start + timedelta(days=20)),  # after the window
    ]
    value, n = experiment.outcome(start, [str(DATIV)], answers)
    assert (value, n) == (pytest.approx(2 / 3), 3)
    assert experiment.outcome(start, [str(DATIV)], answers[:2]) == (None, 2)


def test_comparison_needs_enough_learners_then_reports_effect_and_uncertainty() -> None:
    small = experiment.compare([0.8] * 5, [0.6] * 5)
    assert small.difference is None
    assert "Not enough data" in small.conclusion

    rng = random.Random(7)
    better = [min(1.0, max(0.0, rng.gauss(0.75, 0.1))) for _ in range(60)]
    worse = [min(1.0, max(0.0, rng.gauss(0.65, 0.1))) for _ in range(60)]
    result = experiment.compare(better, worse)
    assert result.difference == pytest.approx(0.1, abs=0.04)
    assert result.ci_low is not None
    assert result.ci_high is not None
    assert result.ci_low < result.difference < result.ci_high
    assert result.p_value is not None
    assert result.p_value < 0.05
    assert result.conclusion.startswith("Personalised practice led to higher accuracy")

    same = experiment.compare(worse[:30], worse[30:])
    assert same.p_value is not None
    assert same.p_value > 0.05
    assert same.conclusion.startswith("No clear difference")


def test_practice_and_the_baseline_concentrate_on_the_two_weakest_topics() -> None:
    topics = [uuid.uuid4() for _ in range(5)]
    history: list[model.Observation] = []
    for topic, results in zip(topics, ["1100", "1110", "0001", "1111111", "11"], strict=True):
        history += obs(topic, results)
    weakest = practice.weakest(model.mastery(history, NOW))
    # Needs-work topics first (lowest estimate first), then developing; never more than two;
    # secure topics and topics without enough evidence are never "weak".
    assert [m.key for m in weakest] == [topics[2], topics[0]]


def test_the_simulation_runs_the_real_selection_and_analysis() -> None:
    from deutschai.evals import practice_simulation as sim

    rng = random.Random(3)
    values = [sim.simulate_learner(True, rng) for _ in range(5)]
    assert all(v is None or 0 <= v <= 1 for v in values)
    trial = sim.run_trial(25, rng, learning_rate=0.2)
    assert trial.n_personalised > 0
    assert trial.n_general > 0


def test_the_forecast_says_which_levels_have_no_lessons_yet() -> None:
    f = model.forecast(
        completed_at=[],
        remaining_lessons=12,
        target_level=CefrLevel.B2,
        now=NOW,
        exam_date=None,
        levels_without_lessons=[CefrLevel.B1, CefrLevel.B2],
    )
    assert f.levels_without_lessons == (CefrLevel.B1, CefrLevel.B2)
    assert "12 published lessons remain" in f.explanation
    assert "no published B1 or B2 lessons yet, so they are not counted" in f.explanation
