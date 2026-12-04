"""Exam blueprints, paper validation, scoring, readiness and the calibration rule
(docs/EXAMS.md). Pure functions; no database."""

import random
import uuid
from datetime import date
from pathlib import Path
from typing import Any

import pytest
import yaml
from pydantic import ValidationError

from deutschai.exam_content import body_with_assets, paper_files, read_paper
from deutschai.modules.content.exam_blueprints import BlueprintFile, Blueprints, blueprints
from deutschai.modules.content.exam_papers import PaperBody, PaperItem, structure_blockers
from deutschai.modules.exams import scoring
from deutschai.modules.exams.service import exam_phase

BP_DIR = Path(__file__).resolve().parents[2] / "src/deutschai/modules/content/exam_blueprints"


def raw(blueprint_id: str) -> dict[str, Any]:
    data: dict[str, Any] = yaml.safe_load(
        (BP_DIR / blueprint_id / "v1.yaml").read_text(encoding="utf-8")
    )
    return data


# --- blueprints ---------------------------------------------------------------------------


def test_the_four_mvp_formats_load_and_say_what_is_unverified() -> None:
    loaded = blueprints()
    assert sorted(loaded.latest) == ["goethe_a1", "goethe_b1", "telc_a1", "telc_b1"]
    for bp in loaded.latest.values():
        assert bp.verification.to_confirm, "every format says what still needs checking"
        assert bp.verification.signed_off_by is None
        assert bp.official_url.startswith("https://")
    goethe = loaded.get("goethe_a1@1")
    assert goethe is not None
    assert [b.minutes for b in goethe.blocks] == [20, 25, 20, 15]
    assert sum(m.reported_max for m in goethe.modules) == 100
    telc = loaded.get("telc_a1")
    assert telc is not None
    assert [(b.key, b.minutes) for b in telc.blocks][1] == ("lesen_schreiben", 45)
    telc_b1 = loaded.get("telc_b1")
    assert telc_b1 is not None
    written = [m for m in telc_b1.modules if m.key != "sprechen"]
    assert sum(m.reported_max for m in written) == 225
    assert all(m.raw_max == m.reported_max for m in written)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda d: d["blocks"].pop(), "exactly one timed block"),
        (lambda d: d["modules"][1]["parts"][0].update(plays=2), "plays is set exactly"),
        (lambda d: d["modules"][0]["parts"][0].pop("plays"), "plays is set exactly"),
        (lambda d: d["pass_rules"][0]["modules"].append("lesen2"), "unknown modules"),
        (lambda d: d["modules"][2]["parts"][1].update(items=2), "scored as a whole"),
    ],
)
def test_inconsistent_blueprints_are_refused(change, message: str) -> None:  # type: ignore[no-untyped-def]
    data = raw("goethe_a1")
    change(data)
    with pytest.raises(ValidationError, match=message):
        BlueprintFile.model_validate(data)


def test_a_blueprint_must_sit_where_its_id_and_version_say(tmp_path: Path) -> None:
    folder = tmp_path / "goethe_a1"
    folder.mkdir()
    (folder / "v2.yaml").write_text(
        yaml.safe_dump(raw("goethe_a1"), allow_unicode=True), encoding="utf-8"
    )
    with pytest.raises(ValueError, match="must match the file's place"):
        Blueprints.load(tmp_path)


# --- papers -------------------------------------------------------------------------------


def _bodies() -> list[tuple[str, PaperBody, str, str]]:
    out = []
    for path in paper_files():
        paper = read_paper(path)
        assets = {s.id: uuid.uuid4() for s in paper.scripts}
        out.append((path.name, body_with_assets(paper, assets), paper.blueprint, paper.level))
    return out


def test_the_practice_papers_match_their_blueprints() -> None:
    bodies = _bodies()
    assert {name for name, *_ in bodies} == {
        "goethe-a1-practice-1.yaml",
        "telc-a1-practice-1.yaml",
    }
    for name, body, key, level in bodies:
        bp = blueprints().get(key)
        assert bp is not None, name
        assert structure_blockers(body, bp, level) == [], name


def test_the_papers_scripts_and_explanations_are_complete() -> None:
    for path in paper_files():
        paper = read_paper(path)
        assert len(paper.scripts) == 15
        assert all(1 <= len(s.lines) <= 6 for s in paper.scripts)
        assert all(len(line.text) <= 400 for s in paper.scripts for line in s.lines)
        body = body_with_assets(paper, {s.id: uuid.uuid4() for s in paper.scripts})
        items = [i for m in body.modules for p in m.parts for i in p.items]
        assert len(items) == 35  # 15 listening, 15 reading, 5 form gaps
        assert all(i.explanation for i in items), "every item explains its answer"
        dialogue = next(s for s in paper.scripts if len({x.voice for x in s.lines}) > 1)
        assert dialogue.transcript.splitlines()[0].split(":")[0] in {
            "Frau 1",
            "Frau 2",
            "Mann 1",
            "Mann 2",
        }
        assert all("computer-generated" in sp for sp in dialogue.speakers)


def test_paper_blockers_name_what_is_missing() -> None:
    bp = blueprints().get("goethe_a1@1")
    assert bp is not None
    _, body, _, _ = _bodies()[0]
    data = body.model_dump(mode="json")
    hoeren = data["modules"][0]["parts"][0]
    hoeren["items"].pop()  # five items where six are needed
    hoeren["items"][0]["correct"] = "z"
    data["modules"][1]["parts"][0]["items"][0]["audio_id"] = "g1_h1_1"
    data["modules"] = data["modules"][:3]  # no speaking
    blockers = structure_blockers(PaperBody.model_validate(data), bp, "A2")
    text = " ".join(blockers)
    assert "The paper is A2 but Goethe A1 is A1." in blockers
    assert "Add the modules sprechen." in blockers
    assert "Hören Teil 1: needs 6 items, has 5." in blockers
    assert "the correct answer is not one of the options" in text
    assert "only listening items play a recording" in text


# --- scoring ------------------------------------------------------------------------------


def item(**fields) -> PaperItem:  # type: ignore[no-untyped-def]
    return PaperItem.model_validate({"id": "x", "prompt": "?", **fields})


def test_items_are_checked_in_code_and_forms_forgive_capitals() -> None:
    choice = item(options=[{"id": "a", "text": "A"}, {"id": "b", "text": "B"}], correct="b")
    assert scoring.check_item("single_choice", choice, {"option_id": "b"})
    assert not scoring.check_item("single_choice", choice, {"option_id": "a"})
    assert not scoring.check_item("single_choice", choice, None)
    assert not scoring.check_item("single_choice", choice, {"option_id": "b", "extra": 1})
    gap = item(accepted=["50667 Köln", "50667, Köln"])
    assert scoring.check_item("gap_fill", gap, {"gaps": ["  50667   köln "]})
    assert not scoring.check_item("gap_fill", gap, {"gaps": ["Köln"]})
    assert not scoring.check_item("gap_fill", gap, {"gaps": ["50667 Köln", "x"]})


def test_raw_points_are_scaled_to_the_reported_maximum_and_pass_rules_applied() -> None:
    bp = blueprints().get("telc_b1")
    assert bp is not None
    written = {}
    for module in bp.modules:
        parts = [
            scoring.PartScore(p.key, p.max_points * 0.6, p.max_points, "scored")
            for p in module.parts
        ]
        written[module.key] = scoring.module_score(module, parts)
    written["sprechen"] = scoring.module_score(
        bp.module("sprechen"),  # type: ignore[arg-type]
        [scoring.PartScore(p.key, 0, p.max_points, "scored") for p in bp.module("sprechen").parts],  # type: ignore[union-attr]
    )
    outcomes = {o.title: o for o in scoring.pass_outcomes(bp, written)}
    assert (outcomes["Written exam"].percent, outcomes["Written exam"].passed) == (60, True)
    assert outcomes["Spoken exam"].passed is False
    # A module still waiting for a score (writing evaluation failed) decides nothing.
    lesen = bp.module("lesen")
    assert lesen is not None
    pending = scoring.module_score(
        lesen, [scoring.PartScore(p.key, 0, p.max_points, "unavailable") for p in lesen.parts]
    )
    assert pending.complete is False
    assert [o.title for o in scoring.pass_outcomes(bp, {**written, "lesen": pending})] == [
        "Spoken exam"
    ]


def test_goethe_a1_listening_points_scale_to_25() -> None:
    bp = blueprints().get("goethe_a1")
    assert bp is not None
    hoeren = bp.module("hoeren")
    assert hoeren is not None
    parts = [
        scoring.PartScore("h1", 6, 6, "scored"),
        scoring.PartScore("h2", 2, 4, "scored"),
        scoring.PartScore("h3", 4, 5, "scored"),
    ]
    score = scoring.module_score(hoeren, parts)
    assert (round(score.points, 1), score.max_points, score.percent) == (20.0, 25, 80)
    writing = scoring.share_part_score(bp.module("schreiben").parts[1], 1.4, "scored", None)  # type: ignore[union-attr]
    assert writing.points == 10  # a share is capped at the part's points


# --- readiness ----------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("percents", "status"),
    [
        ([], "no_evidence"),
        ([45], "not_ready"),
        ([52], "getting_close"),
        ([71], "practice_ready"),
        ([55, 71], "getting_close"),  # the mock before was below the pass mark
        ([75, 66], "getting_close"),
    ],
)
def test_readiness_status_follows_the_pass_mark(percents: list[int], status: str) -> None:
    assert scoring.readiness_status(percents, 60) == status


def test_the_weakest_parts_come_from_recent_results() -> None:
    gaps = scoring.weakest_parts(
        {"h1": [90, 90], "h2": [20, 40, 100, 100, 100, 100, 100], "l3": [50], "s2": [79]}
    )
    assert gaps == [("l3", 50), ("s2", 79)]


def test_exam_phases() -> None:
    today = date(2026, 12, 4)
    assert exam_phase(None, today) == (None, None)
    assert exam_phase(date(2027, 2, 1), today)[1] == "preparing"
    assert exam_phase(date(2026, 12, 31), today) == (27, "sprint")
    assert exam_phase(date(2026, 12, 6), today) == (2, "final_days")
    assert exam_phase(date(2026, 12, 1), today) == (-3, "after_exam")


# --- calibration (PRD EXM-FR-11), with synthetic data ---------------------------------------


def synthetic(n: int, noise: float, seed: int = 7) -> list[tuple[float, float]]:
    rng = random.Random(seed)  # noqa: S311 (synthetic test data)
    out = []
    for _ in range(n):
        ability = rng.uniform(30, 95)
        out.append((ability, max(0.0, min(100.0, ability + rng.gauss(0, noise)))))
    return out


def test_spearman_handles_ties_and_constant_series() -> None:
    assert scoring.spearman([1, 2, 3, 4], [10, 20, 30, 40]) == pytest.approx(1.0)
    assert scoring.spearman([1, 2, 3, 4], [40, 30, 20, 10]) == pytest.approx(-1.0)
    assert scoring.spearman([1, 2, 2, 3], [1, 2, 2, 3]) == pytest.approx(1.0)
    assert scoring.spearman([1, 1, 1], [1, 2, 3]) is None
    assert scoring.spearman([1, 2], [1, 2]) is None


def test_the_calibration_rule() -> None:
    strong = synthetic(250, noise=6)
    outcome = scoring.calibrate(strong, previously_calibrated=False)
    assert outcome.status == "calibrated"
    assert outcome.rho is not None
    assert outcome.rho >= 0.7
    assert outcome.band_percent is not None
    assert 5 < outcome.band_percent < 20
    # Too few results: practice, however good the match.
    assert scoring.calibrate(strong[:199], previously_calibrated=False).status == "practice"
    # A weaker match: not enough to become calibrated, enough to stay calibrated.
    middling = synthetic(250, noise=22, seed=3)
    rho = scoring.calibrate(middling, previously_calibrated=False).rho
    assert rho is not None
    assert 0.6 <= rho < 0.7
    assert scoring.calibrate(middling, previously_calibrated=False).status == "practice"
    assert scoring.calibrate(middling, previously_calibrated=True).status == "calibrated"
    # Below 0.6 the label reverts.
    weak = synthetic(250, noise=35, seed=5)
    weak_rho = scoring.calibrate(weak, previously_calibrated=True).rho
    assert weak_rho is not None
    assert weak_rho < 0.6
    assert scoring.calibrate(weak, previously_calibrated=True).status == "practice"
