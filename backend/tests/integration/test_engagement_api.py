import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.models import NotificationCategory
from deutschai.modules.engagement.repository import EngagementRepository
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import World
from tests.integration.content_fixtures import ok

pytestmark = pytest.mark.integration
MISSING = "0193b1f2-7c1e-7a10-9d2e-4b5f0c7e8a11"


def test_achievement_catalogue_is_managed_by_admins(world: World) -> None:
    admin, learner = world.user(Role.ADMIN), world.user()
    body = {"code": "first_lesson", "title": "First lesson", "description": "Finished a lesson."}
    assert learner.post("/v1/admin/achievements", json=body).status_code == 403
    assert world.user(Role.CONTENT_EDITOR).get("/v1/admin/achievements").status_code == 403

    created = ok(admin.post("/v1/admin/achievements", json=body), 201)
    duplicate = admin.post("/v1/admin/achievements", json=body)
    assert (duplicate.status_code, duplicate.json()["code"]) == (409, "conflict")
    ok(
        admin.post(
            "/v1/admin/achievements",
            json={"code": "streak_7", "title": "Seven days", "description": "Practised a week."},
        ),
        201,
    )

    retired = ok(admin.patch(f"/v1/admin/achievements/{created['id']}", json={"status": "retired"}))
    assert retired["status"] == "retired"
    assert admin.patch(f"/v1/admin/achievements/{MISSING}", json={"title": "x"}).status_code == 404

    catalogue = [a["code"] for a in ok(learner.get("/v1/achievements"))["items"]]
    assert catalogue == ["streak_7"]  # retired achievements are hidden from learners
    everything = {a["code"] for a in ok(admin.get("/v1/admin/achievements"))["items"]}
    assert everything == {"first_lesson", "streak_7"}


def test_marking_one_notification_read(world: World) -> None:
    learner = world.user()

    async def seed(session: AsyncSession) -> str:
        note = await EngagementRepository(session, learner.user_id).notify(
            NotificationCategory.ACHIEVEMENT, "Well done", "You earned a badge.", {"code": "x"}
        )
        return str(note.id)

    note_id = world.run(seed)
    read = ok(learner.post(f"/v1/notifications/{note_id}/read"))
    assert read["read_at"]
    assert read["data"] == {"code": "x"}
    again = ok(learner.post(f"/v1/notifications/{note_id}/read"))
    assert again["read_at"] == read["read_at"]
    assert learner.post(f"/v1/notifications/{MISSING}/read").status_code == 404
