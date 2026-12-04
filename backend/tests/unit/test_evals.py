"""The correction benchmark's data and scoring (no AI calls; running it is documented in
docs/TUTOR.md)."""

from decimal import Decimal

from deutschai.evals.corrections import Outcome, load, render, score
from deutschai.modules.ai.outputs import Correction


def _correction(corrected: str, categories: list[str]) -> Correction:
    return Correction.model_validate(
        {
            "is_correct": not categories,
            "corrected": corrected,
            "errors": [
                {"category": c, "wrong": "x", "right": "y", "explanation": "e"} for c in categories
            ],
            "explanation": "e",
            "examples": [],
            "exercises": [],
        }
    )


def test_the_benchmark_file_is_complete_and_unreviewed() -> None:
    benchmark = load()
    wrong = [i for i in benchmark.items if not i.correct]
    right = [i for i in benchmark.items if i.correct]
    assert (len(wrong), len(right)) == (30, 11)
    assert benchmark.reviewed_by is None
    # Every error category of the learner profile is covered at least once.
    covered = {c for i in wrong for c in i.categories}
    assert covered >= {
        "gender",
        "case",
        "adjective_ending",
        "verb_position",
        "conjugation",
        "preposition",
        "spelling",
        "vocabulary",
    }


def test_scoring_counts_detection_false_alarms_exact_fixes_and_categories() -> None:
    benchmark = load()
    by_id = {i.id: i for i in benchmark.items}
    outcomes = [
        # Exactly right, with a matching category.
        Outcome(
            "c01", _correction(by_id["c01"].accepted[0], ["conjugation"]), 800, Decimal("0.002")
        ),
        # Detected, but corrected differently and with another category.
        Outcome("c06", _correction("Ich habe einen Hund!", ["spelling"]), 1200, Decimal("0.002")),
        # Missed: reported as correct.
        Outcome("c17", _correction(by_id["c17"].text, []), 900, Decimal("0.002")),
        # A false alarm on a correct sentence.
        Outcome("k01", _correction("Mein Name ist Ravi. Ich bin ein Ingenieur.", ["other"]), 700),
        # No valid answer.
        Outcome("k02", None, error="ai_unavailable"),
    ]
    report = score(benchmark, outcomes)
    assert report.items == 41
    # 36 items were not run at all, so they count as invalid.
    assert report.valid_output_rate == round(4 / 41, 3)
    assert report.detection_recall == round(2 / 30, 3)
    assert report.false_alarm_rate == round(1 / 11, 3)
    assert report.exact_correction_rate == round(1 / 30, 3)
    assert report.category_hit_rate == 0.5
    assert report.total_cost_usd == "0.006000"
    assert report.latency_p50_ms == 850  # median of 700, 800, 900 and 1200
    text = render(report)
    assert "NOT yet reviewed by a teacher" in text
    assert "k01: false alarm" in text
    assert "c06: corrected to 'Ich habe einen Hund!'" in text
