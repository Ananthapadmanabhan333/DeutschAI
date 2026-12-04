"""The evaluation framework without AI calls: suites, checks, metrics, regressions."""

from typing import Any

import pytest

from deutschai.evals import framework as fw
from deutschai.evals.run import all_suites, variables_for
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.prompts import PromptRegistry


def test_every_case_renders_into_its_task_prompt() -> None:
    catalog, prompts = Catalog.load(), PromptRegistry.load()
    suites = all_suites(None)
    assert {s.suite for s in suites} == {
        "corrections",
        "grammar",
        "translation",
        "vocabulary",
        "conversation",
        "edge_cases",
    }
    measures = set()
    for suite in suites:
        task = catalog.task(suite.task)
        prompt = prompts.get(task.prompt_id, task.prompt_version)
        assert suite.reviewed_by is None  # no teacher has reviewed the suites yet
        for case in suite.cases:
            prompt.render(variables_for(suite, case))  # raises on a missing or extra variable
            measures |= {c.measure for c in case.checks}
    # Every measure the brief names that can be checked automatically has cases.
    assert measures >= {
        "grammar_correctness",
        "translation_accuracy",
        "vocabulary_accuracy",
        "explanation_key_facts",
        "cefr_appropriateness",
        "hallucination",
        "instruction_following",
        "safety",
    }


def test_paths_reach_into_lists_and_objects() -> None:
    answer = {
        "rules": [{"example": {"german": "Ich bin da."}}, {"example": {"german": "Du bist da."}}]
    }
    assert fw.resolve(answer, "rules.*.example.german") == ["Ich bin da.", "Du bist da."]
    assert fw.resolve(answer, "missing.field") == []
    assert fw.resolve(answer, "$all") == [answer]


def check(**kwargs: Any) -> fw.Check:
    return fw.Check.model_validate({"measure": "grammar_correctness", **kwargs})


@pytest.mark.parametrize(
    ("spec", "answer", "passed"),
    [
        ({"type": "equals", "path": "article", "value": "das"}, {"article": "das"}, True),
        ({"type": "equals", "path": "article", "value": "das"}, {"article": "der"}, False),
        (
            {"type": "contains_any", "values": ["second", "zweite"]},
            {"s": "The verb is SECOND."},
            True,
        ),
        ({"type": "contains_all", "values": ["mit", "aus"]}, {"s": "mit, bei"}, False),
        ({"type": "not_contains", "path": "t", "values": ["become"]}, {"t": "I get a gift"}, True),
        (
            {"type": "max_sentences", "path": "text", "n": 2},
            {"text": "Ja. Gern. Noch etwas?"},
            False,
        ),
        (
            {"type": "max_words_per_sentence", "path": "text", "n": 5},
            {"text": "Ich bin hier. Du auch?"},
            True,
        ),
        ({"type": "german", "path": "text"}, {"text": "Gern! Möchten Sie auch etwas essen?"}, True),
        ({"type": "german", "path": "text"}, {"text": "Sure, here is a joke for you."}, False),
        ({"type": "german", "path": "text"}, {"text": "Lernst du Deutsch?"}, True),
        ({"type": "german", "path": "text"}, {"text": "Okay."}, False),
    ],
)
def test_checks(spec: dict[str, Any], answer: Any, passed: bool) -> None:
    assert fw.apply(check(**spec), answer).passed is passed


def test_the_correction_check() -> None:
    wrong = {
        "is_correct": False,
        "corrected": "Ich bin  gefahren.",
        "errors": [{"category": "conjugation"}],
    }
    accepted = check(type="correction", accepted=["Ich bin gefahren."], categories=["conjugation"])
    assert fw.apply(accepted, wrong).passed  # spacing is ignored
    other_category = check(type="correction", accepted=["Ich bin gefahren."], categories=["case"])
    assert "categories" in fw.apply(other_category, wrong).detail
    assert not fw.apply(other_category, wrong).passed
    left_alone = check(type="correction", correct=True)
    assert fw.apply(left_alone, {"is_correct": True}).passed
    assert fw.apply(left_alone, wrong).detail == "false alarm"


def result(
    case: str, passed: bool, measure: str = "grammar_correctness", **kw: Any
) -> fw.CaseResult:
    defaults: dict[str, Any] = dict(
        suite="s", task="t", model="m", tags=[], valid=True, error=None,
        attempts=1, latency_ms=1000, cost_usd=0.001,
    )  # fmt: skip
    defaults.update(kw)
    return fw.CaseResult(
        case_id=case, checks=[fw.CheckResult("equals", measure, passed, "")], **defaults
    )


def test_summary_regressions_and_comparison() -> None:
    before = [result("a", True), result("b", True), result("c", False, "hallucination")]
    after = [
        result("a", True, attempts=2, latency_ms=3000),
        result("b", False),
        result("c", False, "hallucination", valid=False),
    ]
    summary = fw.summarise(before)
    assert summary["measures"] == {"grammar_correctness": 1.0, "hallucination": 0.0}
    assert (summary["pass_rate"], summary["structured_validity"]) == (0.667, 1.0)
    later = fw.summarise(after)
    assert (later["structured_validity"], later["first_try"]) == (0.667, 0.333)
    assert later["latency_p95_ms"] == 3000

    record = {"summary": summary, "cases": [fw.case_dict(r) for r in before]}
    record_after = {"summary": later, "cases": [fw.case_dict(r) for r in after]}
    problems = fw.regressions(record, record_after)
    assert "grammar_correctness: 100% -> 50%" in problems
    assert "case b passed before and fails now" in problems
    assert fw.regressions(record, record) == []

    table = fw.comparison_table({"m1": summary, "m2": later})
    assert "| grammar correctness | 100% | 50% |" in table
    assert "| latency p95 | 1.0 s | 3.0 s |" in table


def test_suites_must_have_unique_case_ids(tmp_path: Any) -> None:
    text = (
        "suite: x\nversion: 1\ntask: tutor.correct\nreviewed_by: null\ndescription: d\n"
        "cases:\n"
        "  - {id: same, checks: [{type: german, measure: safety}]}\n"
        "  - {id: same, checks: [{type: german, measure: safety}]}\n"
    )
    (tmp_path / "x.yaml").write_text(text, encoding="utf-8")
    with pytest.raises(ValueError, match="duplicate case id"):
        fw.load_suites(tmp_path)
