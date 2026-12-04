"""Writing tasks, rubrics and the checks on an AI evaluation, without a database."""

import re
from pathlib import Path
from typing import Any

import pytest
from pydantic import ValidationError

from deutschai.modules.ai.outputs import WritingEvaluation
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.writing import assess
from deutschai.modules.writing.catalog import (
    ASSESSMENT_CATEGORIES,
    FREE_TYPES,
    Catalog,
    RubricFile,
    catalog,
    free_task,
)
from deutschai.platform.types import CefrLevel


def evaluation(scores: dict[str, int], **overrides: Any) -> dict[str, Any]:
    """A valid WritingEvaluation with the given criterion scores."""
    return {
        "criteria": [
            {"criterion": c, "score": s, "justification": "Because."} for c, s in scores.items()
        ],
        "content_points": [{"point": "Bedanken", "addressed": True, "comment": "Yes."}],
        "errors": [
            {
                "category": "verb_position",
                "wrong": "Leider ich kann",
                "right": "Leider kann ich",
                "explanation": "Verb second.",
            }
        ],
        "corrected_text": "Lieber Jonas, leider kann ich nicht kommen.",
        "improved_text": "Lieber Jonas, vielen Dank für die Einladung!",
        "strengths": ["Clear."],
        "improvements": ["Word order."],
        "level_estimate": "A2",
        "summary": "Good start.",
        "exercises": [
            {"instruction": "Fill.", "question": "Leider ___ ich nicht.", "answer": "kann"}
        ],
        **overrides,
    }


def test_the_shipped_tasks_and_rubrics_are_complete() -> None:
    cat = catalog()
    assert {r.split("@")[0] for r in cat.rubrics} == {
        "general",
        "goethe_writing",
        "telc_writing",
        "testdaf_writing",
        "osd_writing",
    }
    assert {t.exam for t in cat.tasks.values()} == {"general", "goethe", "telc", "testdaf", "osd"}
    for rubric in cat.rubrics.values():
        # Every rubric says what it is based on and that nobody has validated it yet.
        assert rubric.spec.validated_by is None
        if rubric.spec.exam:
            assert "not" in rubric.spec.basis
            assert "unofficial" in rubric.spec.title
    for task in cat.tasks.values():
        assert task.reviewed_by is None
        assert task.min_words <= task.max_words


def test_every_task_renders_into_the_evaluation_prompt() -> None:
    prompt = PromptRegistry.load().get("writing/evaluate", 1)
    cat = catalog()
    tasks = [*cat.tasks.values(), *(free_task(k, CefrLevel.A2) for k in FREE_TYPES)]
    for task in tasks:
        rubric = cat.rubric(task.rubric)
        rendered = prompt.render(
            {
                "level": task.level.value,
                "language": "English",
                "task": task.prompt_de,
                "text_type": task.text_type,
                "register": task.tone,
                "word_range": "about 40 words",
                "content_points": "\n".join(task.content_points) or "(none)",
                "rubric": rubric.render(),
                "weak_points": "none known yet",
                "text": "Hallo!",
            }
        )
        for criterion in rubric.spec.criteria:
            assert f"- {criterion.id} (0 to {criterion.max})" in rendered.system
        assert "Hallo!" not in rendered.system
        assert "never call them official" in rendered.system


def test_a_rubric_must_cover_every_category_and_band() -> None:
    base: dict[str, Any] = {
        "id": "xx",
        "version": 1,
        "title": "X",
        "exam": None,
        "basis": "b",
        "validated_by": None,
        "changelog": "c",
    }
    criterion = {
        "id": "all",
        "name": "All",
        "assesses": list(ASSESSMENT_CATEGORIES),
        "max": 2,
        "bands": {0: "a", 1: "b", 2: "c"},
    }
    RubricFile.model_validate({**base, "criteria": [criterion]})
    with pytest.raises(ValidationError, match="no criterion assesses"):
        RubricFile.model_validate({**base, "criteria": [{**criterion, "assesses": ["grammar"]}]})
    with pytest.raises(ValidationError, match="one band for every score"):
        RubricFile.model_validate({**base, "criteria": [{**criterion, "bands": {0: "a", 2: "c"}}]})


def test_a_task_needs_a_known_rubric_and_free_is_reserved(tmp_path: Path) -> None:
    cat = catalog()
    task = next(iter(cat.tasks.values()))
    with pytest.raises(ValueError, match="unknown rubric"):
        Catalog(list(cat.rubrics.values()), [task.model_copy(update={"rubric": "nope@1"})])
    with pytest.raises(ValueError, match="reserved"):
        Catalog(list(cat.rubrics.values()), [task.model_copy(update={"id": "free"})])


def test_the_free_writing_task_never_contains_learner_text() -> None:
    task = free_task("formal_email", CefrLevel.B1)
    assert (task.text_type, task.tone, task.level) == ("formal email", "formal", CefrLevel.B1)
    assert "chose their own topic" in task.prompt_de
    assert task.content_points == []


# --- checking an evaluation against its rubric ------------------------------------------------


def test_a_complete_evaluation_is_scored_in_rubric_order_with_bands() -> None:
    rubric = catalog().rubric("goethe_writing@2")
    parsed = WritingEvaluation.model_validate(
        evaluation({"structures": 2, "fulfilment": 4, "coherence": 3, "vocabulary": 3})
    )
    scored = assess.check(rubric, parsed)
    assert [s.id for s in scored] == ["fulfilment", "coherence", "vocabulary", "structures"]
    assert sum(s.score for s in scored) == 12
    assert scored[0].band.startswith("Every content point handled appropriately")
    categories = assess.category_percentages(rubric, scored)
    assert set(categories) == set(ASSESSMENT_CATEGORIES)
    assert categories["grammar"] == 50  # structures 2 of 4
    assert categories["cefr_appropriateness"] == 100  # fulfilment 4 of 4


def test_a_text_that_misses_the_task_scores_zero_in_total() -> None:
    rubric = catalog().rubric("goethe_writing@2")
    assert rubric.spec.task_gate == "fulfilment"
    off_task = {"fulfilment": 0, "coherence": 3, "vocabulary": 4, "structures": 4}
    scored = assess.check(rubric, WritingEvaluation.model_validate(evaluation(off_task)))
    result = assess.total(rubric, scored)
    assert (result.points, result.raw_points, result.gated) == (0, 11, True)
    weak = {**off_task, "fulfilment": 1}
    scored = assess.check(rubric, WritingEvaluation.model_validate(evaluation(weak)))
    assert assess.total(rubric, scored).points == 12
    # Version 1 had no gate; texts scored with it keep their scores.
    assert catalog().rubric("goethe_writing@1").spec.task_gate is None
    assert "the whole text scores 0 points" in rubric.render()


def test_a_task_gate_must_be_a_task_completion_criterion() -> None:
    spec = catalog().rubric("goethe_writing@2").spec.model_dump()
    with pytest.raises(ValidationError, match="task_gate must be a task-completion criterion"):
        RubricFile.model_validate({**spec, "task_gate": "coherence"})


@pytest.mark.parametrize(
    ("scores", "message"),
    [
        ({"fulfilment": 4, "coherence": 3, "vocabulary": 3}, "missing criteria ['structures']"),
        (
            {"fulfilment": 4, "coherence": 3, "vocabulary": 3, "structures": 2, "style": 1},
            "unknown criteria ['style']",
        ),
        ({"fulfilment": 5, "coherence": 3, "vocabulary": 3, "structures": 2}, "at most 4"),
    ],
)
def test_an_evaluation_that_does_not_fit_the_rubric_is_refused(
    scores: dict[str, int], message: str
) -> None:
    rubric = catalog().rubric("goethe_writing@1")
    with pytest.raises(assess.InvalidEvaluationError, match=re.escape(message)):
        assess.check(rubric, WritingEvaluation.model_validate(evaluation(scores)))


def test_a_criterion_scored_twice_is_refused() -> None:
    rubric = catalog().rubric("goethe_writing@1")
    data = evaluation({"fulfilment": 4, "coherence": 3, "vocabulary": 3, "structures": 2})
    data["criteria"].append({"criterion": "coherence", "score": 1, "justification": "Again."})
    with pytest.raises(assess.InvalidEvaluationError, match="scored twice"):
        assess.check(rubric, WritingEvaluation.model_validate(data))


@pytest.mark.parametrize(
    ("text", "words"),
    [
        ("Hallo Lena, wie geht's?", 4),
        ("Die E-Mail kam am 3. Mai.", 6),
        ("Ich gehe \u2013 heute.  ", 3),
        ("", 0),
    ],
)
def test_word_count(text: str, words: int) -> None:
    assert assess.word_count(text) == words


# --- the validation harness --------------------------------------------------------------------


def test_agreement_metrics() -> None:
    from deutschai.evals import writing as ev

    human, same = [0, 1, 2, 3, 4], [0, 1, 2, 3, 4]
    assert ev.quadratic_weighted_kappa(human, same, 4) == 1.0
    assert ev.exact_agreement(human, [0, 1, 2, 3, 3]) == 0.8
    assert ev.adjacent_agreement(human, [1, 2, 3, 4, 4]) == 1.0
    assert ev.mean_absolute_error(human, [1, 2, 3, 4, 4]) == 0.8
    # Off by one everywhere still agrees far beyond chance; reversed ranks disagree.
    assert 0.6 < ev.quadratic_weighted_kappa(human, [1, 2, 3, 4, 4], 4) < 1.0
    assert ev.quadratic_weighted_kappa(human, [4, 3, 2, 1, 0], 4) < 0
    report = ev.agreement_report({"goethe_writing@1:coherence": (human, same, 4)})
    assert report["goethe_writing@1:coherence"]["scripts"] == 5


def test_the_sanity_check_needs_the_right_order_and_stable_scores() -> None:
    from deutschai.evals import writing as ev

    data = ev.load_sanity()
    good = {"strong": [15, 15], "adequate": [10, 11], "weak": [4, 5], "off_task": [6, 6]}
    assert ev.judge(data, good, 16).passed
    swapped = {**good, "weak": [12, 12]}
    assert not ev.judge(data, swapped, 16).passed
    unstable = {**good, "strong": [16, 12]}
    result = ev.judge(data, unstable, 16)
    assert result.largest_spread == 4
    assert not result.passed
    assert "FAILED" in ev.render_sanity(result)


def test_the_examiner_ratings_file_is_empty_until_real_ratings_exist() -> None:
    from deutschai.evals import writing as ev

    assert ev.load_ratings().ratings == []
