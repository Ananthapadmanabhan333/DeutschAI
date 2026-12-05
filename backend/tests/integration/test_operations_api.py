"""Operations through the API with real PostgreSQL (docs/OPERATIONS.md).

Checked here: staff changes recorded in the audit log in the same transaction (and not when
they fail), with reasons required for sensitive actions; the log can't be changed; staff need
an MFA-verified session; user search; runtime configuration (feature switches, validation,
reset, the app's minimum version); the support overview (recorded) and the data export; and
learners' reports on AI answers through triage and a reply.
"""

import json
import uuid
from typing import Any

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from deutschai.modules.ai.types import Provider
from deutschai.modules.identity.permissions import Role
from tests.conftest import make_token
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok
from tests.unit.test_ai_gateway import Scripted
from tests.unit.test_tutor import CORRECTION

pytestmark = pytest.mark.integration


def audit(world: World, **filters: Any) -> list[dict[str, Any]]:
    admin = world.user(Role.ADMIN)
    return ok(admin.get("/v1/admin/audit", params={**filters, "limit": 50}))["items"]


def test_staff_changes_are_audited_with_their_reason(world: World) -> None:
    admin = world.user(Role.ADMIN)
    learner = world.user()
    uid = str(learner.user_id)

    # A role change needs a reason; without one nothing changes and nothing is recorded.
    assert admin.put(f"/v1/admin/users/{uid}/roles/support").status_code == 400
    ok(admin.put(f"/v1/admin/users/{uid}/roles/support", params={"reason": "New support hire"}))
    ok(
        admin.patch(
            f"/v1/admin/users/{uid}/status",
            json={"status": "suspended", "reason": "Ticket 4411: account sharing"},
        )
    )
    # A change that fails (unknown user) leaves no record.
    missing = uuid.uuid4()
    response = admin.put(f"/v1/admin/users/{missing}/roles/support", params={"reason": "x" * 5})
    assert response.status_code == 404

    events = audit(world, target=uid)
    assert [e["action"] for e in events] == [
        "PATCH /v1/admin/users/{user_id}/status",
        "PUT /v1/admin/users/{user_id}/roles/{role}",
    ]
    status, role = events
    assert status["actor_id"] == str(admin.user_id)
    assert status["actor_roles"] == ["admin"]
    assert status["reason"] == "Ticket 4411: account sharing"
    assert status["body"] == {
        "json": {"status": "suspended", "reason": "Ticket 4411: account sharing"}
    }
    assert role["reason"] == "New support hire"
    assert role["params"] == {"user_id": uid, "role": "support"}
    assert audit(world, target=str(missing)) == []
    assert audit(world, actor=str(admin.user_id), action="roles")[0]["target_id"] == uid


def test_the_audit_log_cannot_be_changed(world: World) -> None:
    admin = world.user(Role.ADMIN)
    ok(
        admin.put(
            f"/v1/admin/users/{world.user().user_id}/roles/finance",
            params={"reason": "Quarterly close"},
        )
    )

    async def tamper(session):  # type: ignore[no-untyped-def]
        await session.execute(text("UPDATE ops.audit_events SET reason = 'changed'"))

    async def remove(session):  # type: ignore[no-untyped-def]
        await session.execute(text("DELETE FROM ops.audit_events"))

    for attempt in (tamper, remove):
        with pytest.raises(DBAPIError, match="cannot be changed or deleted"):
            world.run(attempt)


def test_only_admins_read_the_audit_log(world: World) -> None:
    for role in (Role.SUPPORT, Role.FINANCE, Role.CONTENT_REVIEWER, Role.AI_QUALITY_REVIEWER):
        assert world.user(role).get("/v1/admin/audit").status_code == 403


def test_staff_need_an_mfa_verified_session(world: World) -> None:
    support = world.user(Role.SUPPORT)
    without_mfa = Actor(world.client, support.user_id)
    without_mfa.headers = {
        "Authorization": f"Bearer {make_token(sub=str(support.user_id), aal='aal1')}"
    }
    response = without_mfa.get("/v1/admin/users")
    assert (response.status_code, response.json().get("code")) == (403, "mfa_required"), (
        response.text
    )
    # The same session still works for the learner side of the app.
    assert without_mfa.get("/v1/me").status_code == 200
    assert support.get("/v1/admin/users").status_code == 200


def test_staff_find_users_by_name_id_or_role(world: World) -> None:
    support = world.user(Role.SUPPORT)
    anna = world.user()
    ok(anna.put("/v1/me/profile", json={"display_name": "Anna Thomas"}))
    reviewer = world.user(Role.CONTENT_REVIEWER)

    found = ok(support.get("/v1/admin/users", params={"q": "thom"}))["items"]
    assert [(u["user_id"], u["display_name"]) for u in found] == [
        (str(anna.user_id), "Anna Thomas")
    ]
    by_id = ok(support.get("/v1/admin/users", params={"q": str(anna.user_id)}))["items"]
    assert [u["user_id"] for u in by_id] == [str(anna.user_id)]
    by_role = ok(support.get("/v1/admin/users", params={"role": "content_reviewer"}))["items"]
    assert [u["user_id"] for u in by_role] == [str(reviewer.user_id)]
    assert by_role[0]["roles"] == ["content_reviewer"]
    assert world.user().get("/v1/admin/users").status_code == 403


def test_runtime_settings_change_without_a_release(world: World) -> None:
    admin = world.user(Role.ADMIN)
    learner = world.user()
    items = {c["key"]: c for c in ok(admin.get("/v1/admin/config"))}
    assert items["feature_tutor"]["effective"] is True
    assert items["feature_tutor"]["value"] is None
    assert items["mobile_min_version"]["type"] == "str"

    ok(
        admin.put(
            "/v1/admin/config/feature_tutor", json={"value": False, "reason": "Provider outage"}
        )
    )
    paused = learner.post("/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."})
    assert (paused.status_code, paused.json()["code"]) == (503, "feature_paused")
    assert paused.json()["detail"].startswith("AI tutor is paused for now")
    assert ok(world.client.get("/v1/app-config"))["features"]["tutor"] is False
    assert learner.get("/v1/ai/conversations").status_code == 200  # reading still works

    ok(
        admin.put(
            "/v1/admin/config/mobile_min_version", json={"value": "0.3.0", "reason": "Sync v2"}
        )
    )
    assert ok(world.client.get("/v1/app-config"))["min_supported_version"] == "0.3.0"

    bad = admin.put(
        "/v1/admin/config/mobile_min_version", json={"value": "three", "reason": "x" * 3}
    )
    assert (bad.status_code, bad.json()["code"]) == (400, "config_value_invalid")
    unknown = admin.put("/v1/admin/config/database_url", json={"value": "x", "reason": "nope"})
    assert (unknown.status_code, unknown.json()["code"]) == (400, "config_key_unknown")
    assert admin.put("/v1/admin/config/feature_tutor", json={"value": True}).status_code == 400

    after = {
        c["key"]: c
        for c in ok(admin.delete("/v1/admin/config/feature_tutor", params={"reason": "Fixed"}))
    }
    assert (after["feature_tutor"]["value"], after["feature_tutor"]["effective"]) == (None, True)
    actions = [e["action"] for e in audit(world, actor=str(admin.user_id))]
    assert actions.count("PUT /v1/admin/config/{key}") == 2
    assert "DELETE /v1/admin/config/{key}" in actions
    assert world.user(Role.SUPPORT).get("/v1/admin/config").status_code == 403


def test_support_sees_a_learner_and_exports_their_data(world: World) -> None:
    support = world.user(Role.SUPPORT)
    learner = world.user()
    ok(learner.put("/v1/me/profile", json={"display_name": "Ravi", "daily_goal_minutes": 30}))
    ok(learner.put("/v1/speech/consent", json={"processing": True, "keep_recordings": False}))

    overview = ok(support.get(f"/v1/admin/support/users/{learner.user_id}"))
    assert overview["account"]["profile"]["display_name"] == "Ravi"
    assert overview["engagement"]["goal_minutes"] == 30
    assert overview["learning"]["lessons_completed"] == 0
    assert overview["speech_consent"]["processing"] is True
    assert (overview["email"], overview["email_lookup"]) == (None, False)
    assert overview["exam"] is None
    viewed = audit(world, target=str(learner.user_id))
    assert [e["action"] for e in viewed] == ["support.view"]

    assert (
        support.post(f"/v1/admin/support/users/{learner.user_id}/export", json={}).status_code
        == 400
    )
    response = support.post(
        f"/v1/admin/support/users/{learner.user_id}/export",
        json={"reason": "Data access request, ticket 77"},
    )
    assert response.status_code == 200
    assert "attachment" in response.headers["content-disposition"]
    data = json.loads(response.content)
    assert data["user_id"] == str(learner.user_id)
    assert data["tables"]["identity.learner_profiles"][0]["display_name"] == "Ravi"
    assert "speech.consents" in data["tables"]
    assert "ops.audit_events" not in data["tables"]
    exported = audit(world, target=str(learner.user_id))[0]
    assert exported["action"] == "POST /v1/admin/support/users/{user_id}/export"
    assert exported["reason"] == "Data access request, ticket 77"

    finance = world.user(Role.FINANCE)
    assert finance.get(f"/v1/admin/support/users/{learner.user_id}").status_code == 403
    assert (
        finance.post(
            f"/v1/admin/support/users/{learner.user_id}/export", json={"reason": "curious"}
        ).status_code
        == 403
    )


@pytest.fixture
def gemini(world: World) -> Any:
    gateway = world.client.app.state.ai
    provider = Scripted(Provider.GEMINI, [])
    saved = dict(gateway.providers)
    gateway.providers.clear()
    gateway.providers[Provider.GEMINI] = provider
    yield provider
    gateway.providers.clear()
    gateway.providers.update(saved)


def test_a_report_on_an_ai_answer_goes_through_the_queue(world: World, gemini: Scripted) -> None:
    learner, other = world.user(), world.user()
    gemini.script.append(json.dumps(CORRECTION))
    answer = ok(
        learner.post("/v1/ai/tutor/correct", json={"text": "Ich habe nach Berlin gefahren."})
    )
    message_id = answer["answer"]["id"]

    body = {
        "feature": "tutor",
        "source_id": message_id,
        "category": "wrong_explanation",
        "comment": "The rule given doesn't match my book.",
    }
    # Only the learner's own AI answers can be reported, once each.
    assert other.post("/v1/reports", json=body).status_code == 404
    mine = ok(learner.post("/v1/reports", json=body), 201)
    assert learner.post("/v1/reports", json=body).status_code == 409
    request_id = answer["request"]["id"]
    assert learner.post("/v1/reports", json={**body, "source_id": request_id}).status_code == 404

    reviewer = world.user(Role.AI_QUALITY_REVIEWER)
    assert ok(reviewer.get("/v1/admin/quality/reports/counts")) == {"new": 1, "in_review": 0}
    (queued,) = ok(reviewer.get("/v1/admin/quality/reports", params={"status": "new"}))["items"]
    context = queued["context"]
    assert context["input"] == "Ich habe nach Berlin gefahren."
    assert context["output"] == answer["answer"]["content"]
    assert context["provider"] == "gemini"
    assert context["model"]
    assert context["prompt_version"]

    ok(reviewer.patch(f"/v1/admin/quality/reports/{mine['id']}", json={"status": "in_review"}))
    closing = reviewer.patch(f"/v1/admin/quality/reports/{mine['id']}", json={"status": "fixed"})
    assert (closing.status_code, closing.json()["code"]) == (400, "resolution_note_required")
    ok(
        reviewer.patch(
            f"/v1/admin/quality/reports/{mine['id']}",
            json={
                "status": "fixed",
                "resolution_note": "Explanation corrected in the correction prompt v4.",
                "fix_link": "https://example.test/tickets/12",
            },
        )
    )
    ok(
        reviewer.post(
            f"/v1/admin/quality/reports/{mine['id']}/reply",
            json={"text": "Thanks, you were right. The explanation is fixed."},
        )
    )
    assert (
        reviewer.post(
            f"/v1/admin/quality/reports/{mine['id']}/reply", json={"text": "Again, thanks."}
        ).status_code
        == 409
    )

    (seen,) = ok(learner.get("/v1/reports"))["items"]
    assert (seen["status"], seen["reply"]) == (
        "fixed",
        "Thanks, you were right. The explanation is fixed.",
    )
    notes = ok(learner.get("/v1/notifications"))["items"]
    assert notes[0]["data"]["kind"] == "report_reply"
    assert notes[0]["title"] == "About the tutor answer you reported"

    assert world.user(Role.SUPPORT).get("/v1/admin/quality/reports").status_code == 403
    assert [e["action"] for e in audit(world, actor=str(reviewer.user_id))] == [
        "POST /v1/admin/quality/reports/{report_id}/reply",
        "PATCH /v1/admin/quality/reports/{report_id}",
        "PATCH /v1/admin/quality/reports/{report_id}",
    ]
