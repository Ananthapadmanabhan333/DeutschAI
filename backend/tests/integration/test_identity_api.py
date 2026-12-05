import uuid

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.models import User
from deutschai.modules.identity.permissions import Role
from tests.integration.conftest import Actor, World

pytestmark = pytest.mark.integration
REASON = {"reason": "Integration test"}

PROFILE = {
    "display_name": "Anju",
    "explanation_language": "ml",
    "route": "nursing",
    "current_level": "A2",
    "target_level": "B2",
    "target_exam": "goethe_b2",
    "exam_date": "2027-06-15",
    "daily_goal_minutes": 30,
    "timezone": "Asia/Kolkata",
}


def test_requests_without_a_token_are_rejected(world: World) -> None:
    response = world.client.get("/v1/me")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthenticated"


def test_first_request_creates_the_user_without_contact_details(world: World) -> None:
    newcomer = Actor(world.client, uuid.uuid4())
    response = newcomer.get("/v1/me")
    assert response.status_code == 200
    body = response.json()
    assert body["user_id"] == str(newcomer.user_id)
    assert body["roles"] == []
    assert body["permissions"] == []
    assert body["profile"] is None

    async def load(session: AsyncSession) -> User | None:
        return await session.get(User, newcomer.user_id)

    user = world.run(load)
    assert user is not None
    assert {c.key for c in User.__mapper__.column_attrs} == {
        "id",
        "status",
        "last_seen_at",
        "created_at",
        "updated_at",
    }


def test_profile_can_be_created_and_replaced(world: World) -> None:
    learner = world.user()
    assert learner.get("/v1/me/profile").status_code == 404
    created = learner.put("/v1/me/profile", json=PROFILE)
    assert created.status_code == 200, created.text
    assert created.json()["route"] == "nursing"
    replaced = learner.put("/v1/me/profile", json={**PROFILE, "daily_goal_minutes": 45})
    assert replaced.json()["daily_goal_minutes"] == 45
    assert learner.get("/v1/me").json()["profile"]["display_name"] == "Anju"


@pytest.mark.parametrize(
    "change",
    [
        {"timezone": "Mars/Olympus"},
        {"daily_goal_minutes": 1},
        {"target_level": "A1"},  # below current level A2
        {"unexpected": True},
        {"target_exam": "Goethe B2!"},
    ],
)
def test_invalid_profiles_are_rejected(world: World, change: dict[str, object]) -> None:
    response = world.user().put("/v1/me/profile", json={**PROFILE, **change})
    assert response.status_code == 400
    assert response.json()["code"] == "validation_failed"


def test_role_changes_take_effect_immediately(world: World) -> None:
    admin = world.user(Role.ADMIN)
    staff = world.user()
    assert staff.get("/v1/admin/content/courses").status_code == 403

    granted = admin.put(f"/v1/admin/users/{staff.user_id}/roles/content_editor", params=REASON)
    assert granted.status_code == 200
    assert granted.json()["roles"] == ["content_editor"]
    assert "content:write" in staff.get("/v1/me").json()["permissions"]
    assert staff.get("/v1/admin/content/courses").status_code == 200

    assert (
        admin.delete(
            f"/v1/admin/users/{staff.user_id}/roles/content_editor", params=REASON
        ).status_code
        == 204
    )
    assert staff.get("/v1/admin/content/courses").status_code == 403  # same token, revoked role


def test_only_admins_manage_roles(world: World) -> None:
    support = world.user(Role.SUPPORT)
    target = world.user()
    assert support.get(f"/v1/admin/users/{target.user_id}").status_code == 200
    response = support.put(f"/v1/admin/users/{target.user_id}/roles/admin", params=REASON)
    assert response.status_code == 403
    assert "roles:manage" in response.json()["detail"]


def test_admin_safeguards(world: World) -> None:
    admin = world.user(Role.ADMIN)
    own_role = admin.delete(f"/v1/admin/users/{admin.user_id}/roles/admin", params=REASON)
    assert own_role.json()["code"] == "cannot_remove_own_admin"
    own_status = admin.patch(
        f"/v1/admin/users/{admin.user_id}/status", json={"status": "suspended", "reason": "Test"}
    )
    assert own_status.json()["code"] == "cannot_suspend_self"
    missing = admin.get(f"/v1/admin/users/{uuid.uuid4()}")
    assert missing.status_code == 404


def test_suspended_users_are_locked_out(world: World) -> None:
    admin = world.user(Role.ADMIN)
    learner = world.user()
    suspended = admin.patch(
        f"/v1/admin/users/{learner.user_id}/status", json={"status": "suspended", "reason": "Test"}
    )
    assert suspended.json()["status"] == "suspended"
    blocked = learner.get("/v1/me")
    assert blocked.status_code == 403
    assert blocked.json()["code"] == "account_suspended"
    admin.patch(
        f"/v1/admin/users/{learner.user_id}/status", json={"status": "active", "reason": "Test"}
    )
    assert learner.get("/v1/me").status_code == 200
