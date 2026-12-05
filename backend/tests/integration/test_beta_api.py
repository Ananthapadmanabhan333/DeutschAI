"""Closed beta (docs/LAUNCH.md): invite codes, the invite gate, in-app feedback and beta
cohorts on the analytics dashboard."""

import re
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from deutschai.main import create_app
from deutschai.modules.identity.permissions import Role
from deutschai.platform.config import Settings
from tests.integration.conftest import Actor, World
from tests.integration.content_fixtures import ok

INVITES = "/v1/admin/invites"


def gate(admin: Actor, on: bool) -> None:
    ok(
        admin.put(
            "/v1/admin/config/beta_invite_required",
            json={"value": on, "reason": "Closed beta" if on else "Launch"},
        )
    )


def invite(staff: Actor, max_uses: int = 5, cohort: str = "pilot-1") -> dict:
    created = staff.post(
        INVITES, json={"label": "Pilot school", "cohort": cohort, "max_uses": max_uses}
    )
    assert created.status_code == 201, created.text
    return created.json()


def test_invite_codes_gate_learners_but_not_staff(world: World) -> None:
    admin = world.user(Role.ADMIN)
    support = world.user(Role.SUPPORT)
    learner = world.user()
    assert ok(learner.get("/v1/me"))["access"] == "full"  # gate off: everyone is in
    assert (
        learner.post(INVITES, json={"label": "x", "cohort": "x", "max_uses": 1}).status_code == 403
    )

    code_one = invite(support)
    assert re.fullmatch(r"[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}", code_one["code"])
    assert code_one["hint"] == code_one["code"][-4:]
    listed = ok(support.get(INVITES))
    assert "code" not in listed[0]  # the code is shown once, at creation
    assert (listed[0]["status"], listed[0]["uses"]) == ("active", 0)

    gate(admin, True)
    newcomer = world.user()
    assert ok(newcomer.get("/v1/me"))["access"] == "invite_required"
    blocked = newcomer.get("/v1/courses")
    assert (blocked.status_code, blocked.json()["code"]) == (403, "invite_required")
    assert support.get("/v1/courses").status_code == 200  # staff are never gated
    assert learner.get("/v1/courses").status_code == 403  # nor grandfathered: no invite yet

    wrong = newcomer.post("/v1/me/invite", json={"code": "AAAA-BBBB-CCCC"})
    assert (wrong.status_code, wrong.json()["code"]) == (400, "invite_invalid")
    # Typed by hand: lower case, no dashes.
    typed = code_one["code"].replace("-", "").lower()
    assert ok(newcomer.post("/v1/me/invite", json={"code": typed})) == {"access": "full"}
    assert ok(newcomer.get("/v1/me"))["access"] == "full"
    assert newcomer.get("/v1/courses").status_code == 200
    ok(newcomer.post("/v1/me/invite", json={"code": typed}))  # again: no second use
    assert ok(support.get(INVITES))[0]["uses"] == 1

    single = invite(support, max_uses=1, cohort="pilot-2")
    ok(learner.post("/v1/me/invite", json={"code": single["code"]}))
    late = world.user()
    used = late.post("/v1/me/invite", json={"code": single["code"]})
    assert (used.status_code, used.json()["code"]) == (409, "invite_used_up")

    revoked = ok(support.post(f"{INVITES}/{code_one['id']}/revoke"))
    assert revoked["status"] == "revoked"
    stopped = late.post("/v1/me/invite", json={"code": code_one["code"]})
    assert (stopped.status_code, stopped.json()["code"]) == (409, "invite_expired")

    gate(admin, False)  # launch: sign-up opens
    assert late.get("/v1/courses").status_code == 200


def test_feedback_reaches_the_triage_queue(world: World) -> None:
    learner = world.user()
    support = world.user(Role.SUPPORT)
    reviewer = world.user(Role.AI_QUALITY_REVIEWER)
    sent = learner.post(
        "/v1/feedback",
        json={
            "kind": "bug",
            "message": "The audio stops after ten seconds.",
            "page": "/listening/abc?token=secret#x",
            "app": "web",
            "app_version": "0.4.1",
        },
    )
    assert sent.status_code == 201, sent.text
    assert sent.json()["status"] == "new"
    bad = learner.post("/v1/feedback", json={"kind": "rant", "message": "Hmm", "app": "web"})
    assert (bad.status_code, bad.json()["code"]) == (400, "validation_failed")
    assert learner.get("/v1/admin/feedback").status_code == 403

    assert ok(support.get("/v1/admin/feedback/counts")) == {"new": 1, "in_review": 0}
    item = ok(reviewer.get("/v1/admin/feedback", params={"status": "new"}))["items"][0]
    assert item["page"] == "/listening/abc"  # the path only: no query string, no fragment
    assert (item["kind"], item["app"], item["app_version"]) == ("bug", "web", "0.4.1")
    done = ok(
        support.patch(
            f"/v1/admin/feedback/{item['id']}",
            json={"status": "resolved", "staff_note": "Fixed in 0.4.2"},
        )
    )
    assert (done["status"], done["handled_by"]) == ("resolved", str(support.user_id))
    assert ok(support.get("/v1/admin/feedback/counts")) == {"new": 0, "in_review": 0}

    exported = ok(
        support.post(
            f"/v1/admin/support/users/{learner.user_id}/export",
            json={"reason": "Data access request"},
        )
    )
    assert exported["tables"]["quality.feedback"][0]["message"].startswith("The audio")


@pytest.fixture
def small(db: str, integration_settings: Settings) -> Iterator[World]:
    """The API with no minimum group, so a handful of test learners are shown."""
    settings = integration_settings.model_copy(update={"analytics_min_group": 1})
    with TestClient(create_app(settings)) as client:
        yield World(client, db)


def test_beta_cohorts_on_the_dashboard(small: World) -> None:
    admin = small.user(Role.ADMIN)
    first = invite(admin, cohort="nurses-1")
    second = invite(admin, cohort="spouses-1")
    for code in (first["code"], first["code"], second["code"]):
        learner = small.user()
        ok(learner.post("/v1/me/invite", json={"code": code}))
        ok(learner.put("/v1/me/profile", json={"display_name": "Beta"}))
    small.user()  # signed up without an invite: in no cohort
    beta = {row["cohort"]: row for row in ok(admin.get("/v1/admin/analytics/dashboard"))["beta"]}
    assert set(beta) == {"nurses-1", "spouses-1"}
    assert (beta["nurses-1"]["joined"], beta["nurses-1"]["onboarded"]) == (2, 2)
    assert beta["spouses-1"]["joined"] == 1
    assert beta["spouses-1"]["active_7d"] == 0
