"""The curriculum importer: validation, idempotency and the review gate."""

from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.content_import import ContentError, run
from deutschai.platform.config import Environment, Settings
from tests.integration.conftest import World

pytestmark = pytest.mark.integration
SAMPLE = Path(__file__).parent / "sample_content"


async def test_imports_once_and_submits_everything_for_review(
    integration_settings: Settings, db: None
) -> None:
    first = await run(integration_settings, SAMPLE)
    assert first.created["lesson"] == 1
    assert first.created["question"] == 7
    assert first.created["vocabulary"] == 3
    assert sum(first.published.values()) == 0

    second = await run(integration_settings, SAMPLE)
    assert sum(second.created.values()) == 0
    assert second.skipped["vocabulary"] == 3
    assert second.skipped["lesson"] == 1


def test_imported_content_awaits_review_until_published(
    world: World, integration_settings: Settings
) -> None:
    import asyncio

    asyncio.run(run(integration_settings, SAMPLE))
    learner = world.user()
    assert learner.get("/v1/courses").json()["items"] == []  # nothing is visible yet

    async def notes(session: AsyncSession) -> set[tuple[str, bool]]:
        rows = await session.execute(
            text("SELECT status, submitted_at IS NOT NULL FROM content.lessons")
        )
        return {(r[0], r[1]) for r in rows}

    assert world.run(notes) == {("draft", True)}


def test_publish_unreviewed_marks_every_item(world: World, integration_settings: Settings) -> None:
    import asyncio

    report = asyncio.run(run(integration_settings, SAMPLE, publish_unreviewed=True))
    assert report.published["lesson"] == 1
    assert report.published["question"] == 0  # questions are published with their exercise
    learner = world.user()
    (course,) = learner.get("/v1/courses").json()["items"]
    detail = learner.get(f"/v1/courses/{course['id']}").json()
    lesson_id = detail["modules"][0]["lessons"][0]["id"]
    lesson = learner.get(f"/v1/lessons/{lesson_id}").json()
    assert [b["kind"] for b in lesson["contents"]] == [
        "text",
        "example",
        "vocabulary_list",
        "grammar_note",
        "exercise",
    ]

    async def review_notes(session: AsyncSession) -> set[str]:
        rows = await session.execute(
            text("SELECT DISTINCT review_note FROM content.vocabulary_items")
        )
        return {r[0] for r in rows}

    (note,) = world.run(review_notes)
    assert "without review by a qualified German teacher" in note


async def test_publish_unreviewed_is_refused_outside_local_and_test(
    integration_settings: Settings,
) -> None:
    staging = integration_settings.model_copy(update={"environment": Environment.STAGING})
    with pytest.raises(ContentError, match="local or test"):
        await run(staging, SAMPLE, publish_unreviewed=True)


async def test_content_errors_say_where(
    integration_settings: Settings, db: None, tmp_path: Path
) -> None:
    for name in ("vocabulary-a1.yaml", "grammar-a1.yaml"):
        (tmp_path / name).write_text((SAMPLE / name).read_text(encoding="utf-8"), encoding="utf-8")
    (tmp_path / "course-a1.yaml").write_text(
        (SAMPLE / "course-a1.yaml")
        .read_text(encoding="utf-8")
        .replace("answer: heißt", "answer: heissen"),
        encoding="utf-8",
    )
    with pytest.raises(
        ContentError,
        match=r"lesson 1 exercise question 1: answer 'heissen' is not one of the options",
    ):
        await run(integration_settings, tmp_path, check=True)
