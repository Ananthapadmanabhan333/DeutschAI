"""Exam preparation through the API with real PostgreSQL (docs/EXAMS.md). Storage is in memory,
the recogniser and the AI provider are scripted.

Checked here: papers published only when they match their blueprint (and exam recordings kept out
of lessons), formats and the plan, a full timed mock scored per the blueprint with its notes,
server-authoritative deadlines and play limits, practice with answers and explanations, writing
that couldn't be scored and is scored again, repeat papers left out of readiness, readiness and
the exam sprint in the learner model, reported results and their verification, calibration, mock
orals from request to report, and ownership.
"""

import hashlib
import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.exam_content import EXAMS_DIR, PaperFile, body_with_assets, read_paper
from deutschai.modules.ai.types import Provider
from deutschai.modules.content.models import AudioAsset, AudioLicence, AudioPurpose
from deutschai.modules.exams.models import AttemptBlock
from deutschai.modules.identity.permissions import Role
from deutschai.platform.storage import MemoryObjectStore
from deutschai.platform.types import CefrLevel, PublicationStatus
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.integration.test_speech_api import ScriptedRecognizer
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_speech import feedback, heard, wav
from tests.unit.test_writing import evaluation

pytestmark = pytest.mark.integration
E = "/v1/exams"
ADMIN = "/v1/admin/content"
GOETHE = EXAMS_DIR / "goethe-a1-practice-1.yaml"
TEXT = (
    "Liebe Petra, leider ich kann am Mittwoch nicht in den Kurs kommen, weil ich zum Arzt "
    "gehen muss. Kannst du mir bitte die Hausaufgaben schicken? Am Freitag bin ich wieder da. "
    "Viele Grüße, Anna"
)
GOETHE_OK = {"fulfilment": 4, "coherence": 3, "vocabulary": 3, "structures": 2}  # 12 of 16


@pytest.fixture
def ai(world: World) -> Iterator[tuple[Scripted, ScriptedRecognizer, MemoryObjectStore]]:
    app = world.client.app
    store, recognizer = MemoryObjectStore(), ScriptedRecognizer()
    gemini = Scripted(Provider.GEMINI, [])
    saved = (
        app.state.content_store,
        app.state.speech_recognizer,
        app.state.speech_store,
        dict(app.state.ai.providers),
    )
    app.state.content_store, app.state.speech_recognizer = store, recognizer
    app.state.speech_store = MemoryObjectStore()
    app.state.ai.providers.clear()
    app.state.ai.providers[Provider.GEMINI] = gemini
    yield gemini, recognizer, store
    app.state.content_store, app.state.speech_recognizer, app.state.speech_store = saved[:3]
    app.state.ai.providers.clear()
    app.state.ai.providers.update(saved[3])


def exam_audio(world: World, paper: PaperFile, *, published: bool = True) -> dict[str, Any]:
    """One voiced exam recording per script, stored directly (voicing is tested elsewhere)."""
    ids: dict[str, Any] = {}

    async def create(session: AsyncSession) -> None:
        for script in paper.scripts:
            sha = hashlib.sha256(f"{paper.slug}/{script.id}".encode()).hexdigest()
            asset = AudioAsset(
                title=script.title,
                cefr_level=CefrLevel.A1,
                storage_key=f"audio/{sha}.wav",
                mime="audio/wav",
                sha256=sha,
                size_bytes=1000,
                duration_ms=3000,
                transcript=script.transcript,
                segments=[{"start_ms": 0, "end_ms": 2500, "text": script.transcript[:400]}],
                speakers=script.speakers,
                is_synthetic=True,
                purpose=AudioPurpose.EXAM,
                licence=AudioLicence.OWNED,
                status=PublicationStatus.PUBLISHED if published else PublicationStatus.DRAFT,
                published_at=datetime.now(UTC) if published else None,
            )
            session.add(asset)
            await session.flush()
            ids[script.id] = asset.id
        await session.commit()

    world.run(create)
    return ids


def publish_paper(world: World, path: Path = GOETHE) -> tuple[str, PaperFile, Any]:
    editor = world.user(Role.CONTENT_EDITOR)
    reviewer = world.user(Role.CONTENT_REVIEWER)
    paper = read_paper(path)
    body = body_with_assets(paper, exam_audio(world, paper))
    created = ok(
        editor.post(
            f"{ADMIN}/exam-papers",
            json={
                "slug": paper.slug,
                "title": paper.title,
                "blueprint": paper.blueprint,
                "cefr_level": paper.level,
                "body": body.model_dump(mode="json"),
            },
        ),
        201,
    )
    assert created["publish_blockers"] == []
    ok(editor.post(f"{ADMIN}/exam-papers/{created['id']}/submit"))
    ok(reviewer.post(f"{ADMIN}/exam-papers/{created['id']}/publish", json={"note": "checked"}))
    return created["id"], paper, body


def correct_answers(body: Any, module: str, wrong: int = 0) -> dict[str, Any]:
    """Every item of a module answered, the first ``wrong`` of them wrongly."""
    out: dict[str, Any] = {}
    items = [i for p in body.module(module).parts for i in p.items]
    for n, item in enumerate(items):
        if item.accepted:
            out[item.id] = {"gaps": [item.accepted[0] if n >= wrong else "falsch"]}
        else:
            choice = (
                item.correct
                if n >= wrong
                else next(o.id for o in item.options if o.id != item.correct)
            )
            out[item.id] = {"option_id": choice}
    return out


def block(attempt: dict[str, Any], key: str) -> dict[str, Any]:
    return next(b for b in attempt["blocks"] if b["key"] == key)


def speak_part(
    learner: Actor, attempt_id: str, part: str, points: int, gemini: Scripted, rec: Any
) -> dict[str, Any]:
    rec.script.append(
        heard(*[(w, 0.9) for w in ["Ich", "heiße", "Anna", "und", "ich", "komme", "aus", "Indien"]])
    )
    statuses = ["covered"] * (points - 1) + ["missing"]
    gemini.script.append(
        json.dumps(
            feedback(
                content_points=[
                    {"point": str(i), "status": s, "note": "ok"} for i, s in enumerate(statuses)
                ],
                corrections=[],
            )
        )
    )
    return ok(
        learner.post(
            f"{E}/attempts/{attempt_id}/speaking/{part}",
            files={"audio": ("take.wav", wav(4), "audio/wav")},
        )
    )


def test_a_paper_is_published_only_when_it_matches_its_blueprint(world: World, ai: Any) -> None:
    editor = world.user(Role.CONTENT_EDITOR)
    reviewer = world.user(Role.CONTENT_REVIEWER)
    paper = read_paper(GOETHE)
    ids = exam_audio(world, paper, published=False)
    body = body_with_assets(paper, ids).model_dump(mode="json")
    draft = ok(
        editor.post(
            f"{ADMIN}/exam-papers",
            json={
                "slug": "draft-paper",
                "title": "Draft",
                "blueprint": "goethe_a1@1",
                "cefr_level": "A1",
                "body": {"modules": body["modules"][:2]},
            },
        ),
        201,
    )
    assert "Add the modules schreiben, sprechen." in draft["publish_blockers"]
    assert draft["blueprint_name"] == "Goethe A1"
    refused = editor.post(f"{ADMIN}/exam-papers/{draft['id']}/submit")
    assert (refused.status_code, refused.json()["code"]) == (409, "exam_paper_not_ready")

    full = ok(editor.patch(f"{ADMIN}/exam-papers/{draft['id']}", json={"body": body}))
    assert full["publish_blockers"]
    assert all(b.startswith("Publish the recording") for b in full["publish_blockers"])

    # Exam recordings use computer voices: they publish, but lessons can't use them.
    asset_id = str(next(iter(ids.values())))
    ok(editor.post(f"{ADMIN}/audio/{asset_id}/submit"))
    published = ok(reviewer.post(f"{ADMIN}/audio/{asset_id}/publish", json={"note": "ok"}))
    assert (published["purpose"], published["is_synthetic"]) == ("exam", True)
    lesson_asset = ok(editor.get(f"{ADMIN}/audio/{asset_id}"))
    assert lesson_asset["publish_blockers"] == []
    lesson_audio = ok(
        editor.post(
            f"{ADMIN}/audio", json={"title": "Lesson", "cefr_level": "A1", "is_synthetic": True}
        ),
        201,
    )
    assert any("recorded by a person" in b for b in lesson_audio["publish_blockers"])

    missing = editor.post(
        f"{ADMIN}/exam-papers",
        json={"slug": "no-format", "title": "X", "blueprint": "goethe_z9@1", "cefr_level": "A1"},
    )
    assert ok(missing, 201)["publish_blockers"] == ["There is no blueprint goethe_z9@1."]


def test_formats_plan_and_papers(world: World, ai: Any) -> None:
    paper_id, _, _ = publish_paper(world)
    learner = world.user()
    formats = {b["id"]: b for b in ok(learner.get(f"{E}/blueprints"))}
    assert set(formats) == {"goethe_a1", "telc_a1", "goethe_b1", "telc_b1"}
    goethe = formats["goethe_a1"]
    assert (goethe["papers"], goethe["total_minutes"]) == (1, 80)
    assert goethe["verification"]["to_confirm"]
    assert goethe["verification"]["signed_off"] is False
    assert "not affiliated" in goethe["note"]
    assert formats["telc_b1"]["modules"][0]["minutes"] == 90  # Lesen shares a 90-minute block

    ok(learner.put("/v1/me/profile", json={"target_exam": "goethe", "target_level": "A1"}))
    plan = ok(learner.get(f"{E}/plan"))
    assert (plan["blueprint_id"], plan["suggested_blueprint_id"]) == (None, "goethe_a1")
    bad = learner.put(f"{E}/plan", json={"blueprint_id": "goethe_a1", "focus_modules": ["x"]})
    assert bad.json()["code"] == "exam_unknown_module"
    exam_day = datetime.now(UTC).date() + timedelta(days=20)
    plan = ok(
        learner.put(
            f"{E}/plan",
            json={
                "blueprint_id": "goethe_a1",
                "exam_date": exam_day.isoformat(),
                "focus_modules": ["hoeren", "lesen", "schreiben", "sprechen"],
            },
        )
    )
    assert (plan["phase"], plan["days_left"], plan["focus_modules"]) == ("sprint", 20, [])
    papers = ok(learner.get(f"{E}/papers", params={"blueprint": "goethe_a1"}))
    assert [(p["id"], p["synthetic_voices"], p["mocks_taken"]) for p in papers] == [
        (paper_id, True, 0)
    ]

    # The exam sprint shows in recommendations, and readiness in the learner model.
    recs = {r["kind"]: r for r in ok(learner.get("/v1/insights/recommendations"))}
    assert recs["exam_weekly_mock"]["href"] == "/exams"
    exam = ok(learner.get("/v1/insights"))["exam"]
    assert exam["short_name"] == "Goethe A1"
    assert {m["status"] for m in exam["modules"]} == {"no_evidence"}
    assert "not exam results" in exam["note"]


def test_a_mock_runs_on_the_server_clock_and_is_scored_per_the_blueprint(
    world: World, ai: Any
) -> None:
    gemini, rec, _ = ai
    paper_id, _, body = publish_paper(world)
    learner = world.user()
    ok(learner.put("/v1/speech/consent", json={"processing": True, "keep_recordings": False}))
    attempt = ok(learner.post(f"{E}/attempts", json={"paper_id": paper_id, "mode": "mock"}), 201)
    aid = attempt["id"]
    assert [b["key"] for b in attempt["blocks"]] == ["hoeren", "lesen", "schreiben", "sprechen"]
    hidden = block(attempt, "hoeren")["modules"][0]["parts"][0]
    assert (hidden["items"], hidden["instructions"]) == ([], None)  # nothing before it starts
    assert any("computer-generated voices" in n for n in attempt["notes"])
    second = learner.post(f"{E}/attempts", json={"paper_id": paper_id, "mode": "mock"})
    assert second.json()["code"] == "exam_mock_in_progress"
    early = learner.post(f"{E}/attempts/{aid}/blocks/lesen/start")
    assert early.json()["code"] == "exam_block_order"

    started = ok(learner.post(f"{E}/attempts/{aid}/blocks/hoeren/start"))
    hoeren = block(started, "hoeren")
    deadline = datetime.fromisoformat(hoeren["deadline_at"])
    begun = datetime.fromisoformat(hoeren["started_at"])
    assert deadline - begun == timedelta(minutes=20)
    again = ok(learner.post(f"{E}/attempts/{aid}/blocks/hoeren/start"))
    assert block(again, "hoeren")["deadline_at"] == hoeren["deadline_at"]  # a reload resets nothing
    audio = hoeren["modules"][0]["parts"][1]["audio"][0]
    assert (audio["url"], audio["plays_allowed"], audio["transcript"]) == (None, 1, None)
    play = ok(learner.post(f"{E}/attempts/{aid}/plays", json={"audio_id": audio["id"]}))
    assert play["plays_left"] == 0
    assert play["url"].startswith("/v1/media/audio/")
    twice = learner.post(f"{E}/attempts/{aid}/plays", json={"audio_id": audio["id"]})
    assert twice.json()["code"] == "exam_plays_used"

    ok(
        learner.put(
            f"{E}/attempts/{aid}/blocks/hoeren/answers",
            json={"answers": correct_answers(body, "hoeren", wrong=3)},
        )
    )
    stray = learner.put(
        f"{E}/attempts/{aid}/blocks/hoeren/answers", json={"answers": {"g1_16": {"option_id": "a"}}}
    )
    assert stray.json()["code"] == "exam_unknown_item"
    done = ok(learner.post(f"{E}/attempts/{aid}/blocks/hoeren/submit"))
    part = block(done, "hoeren")["modules"][0]["parts"][0]
    assert part["items"][0]["correct"] is False
    assert part["items"][0]["explanation"]
    assert part["audio"][0]["transcript"]  # transcripts after the block
    late = learner.put(f"{E}/attempts/{aid}/blocks/hoeren/answers", json={"answers": {}})
    assert late.json()["code"] == "exam_block_submitted"

    # Lesen: the time runs out. The block closes with what was saved, at its deadline.
    ok(learner.post(f"{E}/attempts/{aid}/blocks/lesen/start"))
    ok(
        learner.put(
            f"{E}/attempts/{aid}/blocks/lesen/answers",
            json={"answers": correct_answers(body, "lesen")},
        )
    )

    async def expire(session: AsyncSession) -> None:
        await session.execute(
            update(AttemptBlock)
            .where(AttemptBlock.block_key == "lesen")
            .values(deadline_at=datetime.now(UTC) - timedelta(minutes=1))
        )
        await session.commit()

    world.run(expire)
    closed = ok(learner.get(f"{E}/attempts/{aid}"))
    assert block(closed, "lesen")["status"] == "submitted"
    assert block(closed, "lesen")["submitted_at"] == block(closed, "lesen")["deadline_at"]
    refused = learner.put(f"{E}/attempts/{aid}/blocks/lesen/answers", json={"answers": {}})
    assert refused.json()["code"] == "exam_block_submitted"

    # Schreiben: the form and the message, evaluated on the rubric.
    ok(learner.post(f"{E}/attempts/{aid}/blocks/schreiben/start"))
    ok(
        learner.put(
            f"{E}/attempts/{aid}/blocks/schreiben/answers",
            json={"answers": correct_answers(body, "schreiben"), "texts": {"s2": TEXT}},
        )
    )
    gemini.script.append(json.dumps(evaluation(GOETHE_OK)))
    written = ok(learner.post(f"{E}/attempts/{aid}/blocks/schreiben/submit"))
    s2 = block(written, "schreiben")["modules"][0]["parts"][1]
    assert s2["score"]["status"] == "scored"
    assert s2["score"]["points"] == 7.5  # 12 of 16 on the rubric, of the part's 10 points
    assert s2["score"]["source_id"]  # the full feedback is a writing submission
    assert s2["writing"]["text"] == TEXT

    # Sprechen: each part once; the share of the task points the AI heard covered.
    ok(learner.post(f"{E}/attempts/{aid}/blocks/sprechen/start"))
    spoken = speak_part(learner, aid, "m1", 7, gemini, rec)
    m1 = block(spoken, "sprechen")["modules"][0]["parts"][0]
    assert m1["score"]["points"] == pytest.approx(3 * 6 / 7, abs=0.01)
    assert m1["speaking"]["transcript"].startswith("Ich heiße Anna")
    rec.script.append(heard(("hallo", 0.9)))
    repeat = learner.post(
        f"{E}/attempts/{aid}/speaking/m1", files={"audio": ("t.wav", wav(4), "audio/wav")}
    )
    assert repeat.json()["code"] == "exam_already_answered"
    rec.script.clear()
    speak_part(learner, aid, "m2", 4, gemini, rec)
    speak_part(learner, aid, "m3", 4, gemini, rec)
    result = ok(learner.post(f"{E}/attempts/{aid}/blocks/sprechen/submit"))

    assert result["status"] == "completed"
    r = result["result"]
    modules = r["modules"]
    assert (modules["hoeren"]["percent"], modules["hoeren"]["points"]) == (80, 20.0)  # 12 of 15
    assert modules["lesen"]["percent"] == 100
    assert modules["schreiben"]["percent"] == 83  # (5 + 7.5) of 15
    assert modules["sprechen"]["percent"] == 77  # (3·6/7 + 6·3/4 + 6·3/4) of 15
    whole = r["pass_rules"][0]
    assert (whole["title"], whole["passed"], whole["min_percent"]) == ("Whole exam", True, 60)
    assert r["label"] == "practice_estimate"
    assert r["counts_for_readiness"] is True
    notes = " ".join(r["notes"])
    for phrase in (
        "Practice estimate",
        "not affiliated",
        "rubric",
        "Speaking practice score",
        "computer-generated voices",
    ):
        assert phrase in notes

    assert ok(learner.get(f"{E}/readiness"))["modules"] == []  # no exam chosen yet
    ok(learner.put(f"{E}/plan", json={"blueprint_id": "goethe_a1"}))
    readiness = {m["key"]: m for m in ok(learner.get(f"{E}/readiness"))["modules"]}
    assert (readiness["hoeren"]["latest_percent"], readiness["hoeren"]["status"]) == (
        80,
        "practice_ready",
    )
    assert readiness["hoeren"]["label"] == "practice_estimate"
    gap = readiness["hoeren"]["gaps"][0]
    assert (gap["part_key"], gap["practice"]["paper_id"]) == ("h1", paper_id)  # 3 of 6 wrong

    # The same paper again: seen items, so the result doesn't count for readiness.
    again = ok(
        learner.post(
            f"{E}/attempts", json={"paper_id": paper_id, "mode": "mock", "modules": ["lesen"]}
        ),
        201,
    )
    assert [b["key"] for b in again["blocks"]] == ["lesen"]
    ok(learner.post(f"{E}/attempts/{again['id']}/blocks/lesen/start"))
    repeat_result = ok(learner.post(f"{E}/attempts/{again['id']}/blocks/lesen/submit"))["result"]
    assert repeat_result["counts_for_readiness"] is False
    assert any("seen its items" in n for n in repeat_result["notes"])
    assert repeat_result["pass_rules"] == []  # the whole-exam rule needs every module
    readiness = {m["key"]: m for m in ok(learner.get(f"{E}/readiness"))["modules"]}
    assert readiness["lesen"]["latest_percent"] == 100

    # Nobody else sees the attempt.
    other = world.user()
    assert other.get(f"{E}/attempts/{aid}").status_code == 404
    history = ok(learner.get(f"{E}/attempts"))
    assert [h["mode"] for h in history] == ["mock", "mock"]


def test_writing_that_could_not_be_scored_is_scored_again(world: World, ai: Any) -> None:
    gemini, _, _ = ai
    paper_id, _, _ = publish_paper(world)
    learner = world.user()
    attempt = ok(
        learner.post(
            f"{E}/attempts", json={"paper_id": paper_id, "mode": "mock", "modules": ["schreiben"]}
        ),
        201,
    )
    aid = attempt["id"]
    ok(learner.post(f"{E}/attempts/{aid}/blocks/schreiben/start"))
    ok(learner.put(f"{E}/attempts/{aid}/blocks/schreiben/answers", json={"texts": {"s2": TEXT}}))
    gemini.script += [TimeoutError("slow")] * 6
    done = ok(learner.post(f"{E}/attempts/{aid}/blocks/schreiben/submit"))
    module = done["result"]["modules"]["schreiben"]
    assert module["complete"] is False
    assert module["parts"]["s2"]["status"] == "unavailable"
    assert module["parts"]["s1"]["status"] == "not_answered"
    gemini.script.clear()
    gemini.script.append(json.dumps(evaluation(GOETHE_OK)))
    rescored = ok(learner.post(f"{E}/attempts/{aid}/rescore"))["result"]["modules"]["schreiben"]
    assert (rescored["complete"], rescored["parts"]["s2"]["points"]) == (True, 7.5)


def test_practice_is_untimed_with_answers_and_explanations(world: World, ai: Any) -> None:
    paper_id, _, body = publish_paper(world)
    learner = world.user()
    bad = learner.post(f"{E}/attempts", json={"paper_id": paper_id, "mode": "practice"})
    assert bad.json()["code"] == "exam_unknown_part"
    attempt = ok(
        learner.post(
            f"{E}/attempts",
            json={
                "paper_id": paper_id,
                "mode": "practice",
                "module_key": "hoeren",
                "part_key": "h2",
            },
        ),
        201,
    )
    aid = attempt["id"]
    (only,) = attempt["blocks"]
    assert (only["key"], only["minutes"], only["deadline_at"]) == ("practice", None, None)
    part = only["modules"][0]["parts"]
    assert [p["key"] for p in part] == ["h2"]
    audio = part[0]["audio"][0]
    assert audio["url"] is not None
    assert audio["plays_allowed"] is None
    for _ in range(3):  # no play limit in practice
        ok(learner.post(f"{E}/attempts/{aid}/plays", json={"audio_id": audio["id"]}))
    answers = {
        k: v
        for k, v in correct_answers(body, "hoeren").items()
        if k in {i["id"] for i in part[0]["items"]}
    }
    ok(learner.put(f"{E}/attempts/{aid}/blocks/practice/answers", json={"answers": answers}))
    done = ok(learner.post(f"{E}/attempts/{aid}/blocks/practice/submit"))
    items = done["blocks"][0]["modules"][0]["parts"][0]["items"]
    assert all(i["correct"] for i in items)
    assert all(i["answer"] in ("a", "b") and i["explanation"] for i in items)
    assert done["result"]["modules"]["hoeren"]["percent"] == 100
    assert done["result"]["counts_for_readiness"] is False
    papers = ok(learner.get(f"{E}/papers"))
    assert papers[0]["practised_parts"] == ["hoeren.h2"]


def test_results_reported_with_consent_verified_by_staff_and_calibration(
    world: World, ai: Any
) -> None:
    learner = world.user()
    support = world.user(Role.SUPPORT)
    consent = ok(learner.get(f"{E}/results/consent"))
    assert "only, together with other learners' results" in consent["text"]
    body = {
        "blueprint_id": "goethe_a1",
        "exam_date": (datetime.now(UTC).date() - timedelta(days=3)).isoformat(),
        "modules": {"hoeren": {"passed": True, "points": 20, "max": 25}},
        "consent": True,
    }
    no_consent = learner.post(f"{E}/results", json={**body, "consent": False})
    assert no_consent.status_code == 400
    future = learner.post(
        f"{E}/results",
        json={**body, "exam_date": (datetime.now(UTC).date() + timedelta(days=1)).isoformat()},
    )
    assert future.json()["code"] == "exam_date_future"
    over = learner.post(
        f"{E}/results",
        json={**body, "modules": {"hoeren": {"passed": True, "points": 30, "max": 25}}},
    )
    assert over.json()["code"] == "exam_points_over_max"
    reported = ok(learner.post(f"{E}/results", json=body), 201)
    assert reported["verification"] == "unverified"

    assert learner.get("/v1/admin/exams/results").status_code == 403
    queue = ok(support.get("/v1/admin/exams/results", params={"verification": "unverified"}))
    assert [q["id"] for q in queue] == [reported["id"]]
    verified = ok(
        support.post(
            f"/v1/admin/exams/results/{reported['id']}/verify",
            json={"verification": "verified", "staff_note": "Saw the certificate."},
        )
    )
    assert verified["verification"] == "verified"

    runs = ok(support.post("/v1/admin/exams/calibration/run"))
    assert len(runs) == 4 + 4 + 4 + 5  # every module of every format
    hoeren = next(
        c for c in runs if (c["blueprint_id"], c["module_key"]) == ("goethe_a1", "hoeren")
    )
    assert (hoeren["status"], hoeren["matched"], hoeren["rho"]) == ("practice", 0, None)

    assert learner.delete(f"{E}/results/{reported['id']}").status_code == 204
    assert ok(learner.get(f"{E}/results")) == []


def test_a_mock_oral_from_request_to_report(world: World, ai: Any) -> None:
    learner = world.user()
    examiner = world.user(Role.EXAMINER)
    ok(learner.put("/v1/me/profile", json={"display_name": "Anna"}))
    request = ok(
        learner.post(
            f"{E}/checkpoints",
            json={
                "blueprint_id": "goethe_a1",
                "availability": "Weekday evenings after 6 pm",
                "time_zone": "Asia/Kolkata",
            },
        ),
        201,
    )
    assert (request["status"], request["meeting_url"]) == ("requested", None)
    twice = learner.post(
        f"{E}/checkpoints",
        json={"blueprint_id": "goethe_a1", "availability": "Any time", "time_zone": "Asia/Kolkata"},
    )
    assert twice.json()["code"] == "checkpoint_open"
    assert learner.get("/v1/admin/exams/checkpoints").status_code == 403

    queue = ok(examiner.get("/v1/admin/exams/checkpoints", params={"status": "requested"}))
    assert [(q["id"], q["learner_name"]) for q in queue] == [(request["id"], "Anna")]
    when = (datetime.now(UTC) + timedelta(days=2)).replace(microsecond=0)
    early = examiner.post(
        f"/v1/admin/exams/checkpoints/{request['id']}/report",
        json={"scores": {"m1": 3}, "report": "x" * 30},
    )
    assert early.json()["code"] == "checkpoint_not_scheduled"
    ok(
        examiner.post(
            f"/v1/admin/exams/checkpoints/{request['id']}/schedule",
            json={"scheduled_at": when.isoformat(), "meeting_url": "https://meet.example.org/a"},
        )
    )
    mine = ok(learner.get(f"{E}/checkpoints"))[0]
    assert (mine["status"], mine["meeting_url"]) == ("scheduled", "https://meet.example.org/a")
    partial = examiner.post(
        f"/v1/admin/exams/checkpoints/{request['id']}/report",
        json={"scores": {"m1": 3}, "report": "x" * 30},
    )
    assert partial.json()["code"] == "checkpoint_scores_incomplete"
    too_high = examiner.post(
        f"/v1/admin/exams/checkpoints/{request['id']}/report",
        json={"scores": {"m1": 4, "m2": 5, "m3": 5}, "report": "x" * 30},
    )
    assert too_high.json()["code"] == "checkpoint_score_range"
    ok(
        examiner.post(
            f"/v1/admin/exams/checkpoints/{request['id']}/report",
            json={
                "scores": {"m1": 3, "m2": 4.5, "m3": 4.5},
                "report": "Clear introduction. Practise asking questions with W-words.",
            },
        )
    )
    mine = ok(learner.get(f"{E}/checkpoints"))[0]
    assert mine["status"] == "completed"
    assert mine["meeting_url"] is None
    assert [s["points"] for s in mine["scores"]] == [3, 4.5, 4.5]
    assert mine["total_percent"] == 80
    assert mine["report"].startswith("Clear introduction")
    assert "not affiliated" in mine["note"]
    closed = learner.post(f"{E}/checkpoints/{request['id']}/cancel")
    assert closed.json()["code"] == "checkpoint_closed"
