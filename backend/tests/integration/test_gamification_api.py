"""XP ledger, levels, quests and the opt-in leaderboard through the API with real PostgreSQL
(animation stage 10).

Checked here: the ledger matches the motivation total and is never doubled by repeated or
late recalculation; a quest's bonus is granted once per period; the leaderboard is empty and
invisible until a learner joins, shows only pseudonyms, ranks by capped weekly XP and forgets
a learner who leaves; no route takes an XP amount from the client.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import (
    LeaderboardMember,
    QuestCompletion,
    XpLedgerEntry,
)
from tests.integration.conftest import Actor, World
from tests.integration.test_motivation_api import (
    answers,
    earlier_today,
    event,
    learner_with_goal,
    published,
)

pytestmark = pytest.mark.integration


def lesson_today(world: World, learner: Actor, course: Any) -> None:
    at = earlier_today()
    exercise = {"exercise_id": course.exercise_id, "responses": answers(course)}
    events = [
        event("exercise.submitted", exercise, at),
        event("lesson.completed", {"lesson_id": course.lesson_id}, at + timedelta(seconds=30)),
    ]
    out = learner.post("/v1/sync/events", json={"events": events}).json()
    assert {o["status"] for o in out["outcomes"]} == {"applied"}, out


def count(world: World, model: Any, user_id: Any) -> int:
    async def work(session: AsyncSession) -> int:
        return int(
            await session.scalar(
                select(func.count()).select_from(model).where(model.user_id == user_id)
            )
            or 0
        )

    return world.run(work)


def test_the_ledger_matches_the_total_and_is_never_doubled(world: World) -> None:
    course = published(world)
    learner = learner_with_goal(world, 5)
    lesson_today(world, learner, course)

    xp = learner.get("/v1/me/xp").json()
    motivation = learner.get("/v1/me/motivation").json()
    assert xp["xp_total"] == motivation["xp_total"] > 0
    assert motivation["level"]["level"] == xp["level"]["level"]
    today = xp["days"][-1]
    assert today["date"] == datetime.now(UTC).date().isoformat()
    assert today["sources"]["lessons"] >= 10
    assert today["sources"]["quests"] >= 20  # "Complete a lesson" at least
    assert sum(today["sources"].values()) == today["xp"] == xp["xp_today"]

    rows = count(world, XpLedgerEntry, learner.user_id)
    for _ in range(3):  # recalculating changes nothing
        assert learner.get("/v1/me/xp").json()["xp_total"] == xp["xp_total"]
        learner.get("/v1/me/quests")
    assert count(world, XpLedgerEntry, learner.user_id) == rows


def test_a_quest_bonus_is_granted_once_per_period(world: World) -> None:
    course = published(world)
    learner = learner_with_goal(world, 5)
    quests = learner.get("/v1/me/quests").json()
    lesson = next(q for q in quests["daily"] if q["code"] == "daily_lesson")
    assert lesson == {
        "code": "daily_lesson",
        "title": "Complete a lesson",
        "description": "Finish one lesson today.",
        "period": "daily",
        "target": 1,
        "progress": 0,
        "xp": 20,
        "completed": False,
    }
    assert {q["code"] for q in quests["weekly"]} >= {"weekly_text", "weekly_lessons"}

    lesson_today(world, learner, course)
    lesson_today(world, learner, course)  # a second lesson the same day: still one bonus
    quests = learner.get("/v1/me/quests").json()
    lesson = next(q for q in quests["daily"] if q["code"] == "daily_lesson")
    assert lesson["completed"]
    assert lesson["progress"] == 1
    completions = count(world, QuestCompletion, learner.user_id)
    learner.get("/v1/me/quests")
    learner.get("/v1/me/motivation")
    assert count(world, QuestCompletion, learner.user_id) == completions


def test_the_leaderboard_is_opt_in_and_shows_only_pseudonyms(world: World) -> None:
    course = published(world)
    anna = learner_with_goal(world, 5)
    ben = learner_with_goal(world, 5)
    lesson_today(world, anna, course)

    board = anna.get("/v1/me/leaderboard").json()
    assert board["joined"] is False
    assert board["entries"] == []
    assert board["you"] is None
    assert count(world, LeaderboardMember, anna.user_id) == 0

    joined = anna.put("/v1/me/leaderboard").json()
    assert joined["joined"] is True
    assert joined["league"] == "A1"  # no level in the profile yet
    alias = joined["alias"]
    assert alias
    assert joined["you"]["alias"] == alias
    assert joined["you"]["rank"] == 1
    assert anna.put("/v1/me/leaderboard").json()["alias"] == alias  # joining again keeps it
    # Ben hasn't joined, so he isn't there.
    assert [e["alias"] for e in joined["entries"]] == [alias]

    ok_ben = ben.put("/v1/me/leaderboard").json()
    entries = ok_ben["entries"]
    assert [e["alias"] for e in entries] == [alias, ok_ben["alias"]]  # Anna has more XP
    assert entries[0]["xp"] > 0
    assert entries[1]["xp"] == 0
    assert set(entries[0]) == {"rank", "alias", "xp", "you"}  # nothing that identifies anyone
    assert [e["you"] for e in entries] == [False, True]

    renamed = anna.post("/v1/me/leaderboard/name").json()
    assert renamed["alias"] != alias

    assert anna.delete("/v1/me/leaderboard").status_code == 204
    assert count(world, LeaderboardMember, anna.user_id) == 0
    assert [e["you"] for e in ben.get("/v1/me/leaderboard").json()["entries"]] == [True]
    assert anna.post("/v1/me/leaderboard/name").status_code == 404


def test_no_gamification_route_takes_an_xp_amount(world: World) -> None:
    learner = learner_with_goal(world, 5)
    before = learner.get("/v1/me/xp").json()["xp_total"]
    # Extra fields are ignored or refused; the total only comes from checked work.
    learner.put("/v1/me/leaderboard", json={"xp": 100_000})
    learner.post("/v1/me/leaderboard/name", json={"xp": 100_000})
    assert learner.get("/v1/me/xp").json()["xp_total"] == before
