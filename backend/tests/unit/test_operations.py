"""Operations rules without a database (docs/OPERATIONS.md): every staff route needs a
permission (so MFA and the audit log apply), the role and permission matrix, runtime setting
validation, and what the audit log keeps of a request body."""

from typing import Any

import pytest
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute

from deutschai.modules.identity.permissions import ROLE_PERMISSIONS, Permission, Role
from deutschai.modules.ops.audit import _body, _target
from deutschai.modules.registry import ROUTERS
from deutschai.platform.errors import AppError
from deutschai.platform.runtime import OVERRIDABLE, validate


def _checks_permission(dependant: Dependant) -> bool:
    for dep in dependant.dependencies:
        if dep.call is not None and getattr(dep.call, "__qualname__", "").startswith("require."):
            return True
        if _checks_permission(dep):
            return True
    return False


def test_every_staff_route_requires_a_permission() -> None:
    routes = [r for router in ROUTERS for r in router.routes if isinstance(r, APIRoute)]
    staff = [r for r in routes if r.path.startswith("/v1/admin")]
    assert len(staff) >= 37  # a sanity check that the routes were found
    missing = [
        f"{sorted(r.methods)} {r.path}" for r in staff if not _checks_permission(r.dependant)
    ]
    assert missing == []


# The documented permission matrix (docs/OPERATIONS.md). Changing a role means changing this.
MATRIX: dict[Role, set[str]] = {
    Role.CONTENT_EDITOR: {"content:read_all", "content:write"},
    Role.CONTENT_REVIEWER: {"content:read_all", "content:publish"},
    Role.SUPPORT: {
        "users:read",
        "users:export",
        "users:delete",
        "billing:read",
        "billing:manage",
        "exams:results",
        "beta:manage",
        "feedback:triage",
    },
    Role.EXAMINER: {"exams:checkpoints"},
    Role.AI_QUALITY_REVIEWER: {"quality:review", "ai:read_usage", "feedback:triage"},
    Role.PRODUCT_ANALYST: {"analytics:read", "ai:read_usage"},
    Role.FINANCE: {
        "billing:read",
        "billing:manage",
        "plans:manage",
        "ai:read_usage",
        "analytics:read",
    },
    Role.ADMIN: {p.value for p in Permission},
}


def test_roles_have_exactly_the_documented_permissions() -> None:
    assert {r: {p.value for p in ps} for r, ps in ROLE_PERMISSIONS.items()} == MATRIX
    assert set(ROLE_PERMISSIONS) == set(Role)
    # Least privilege: only admins may manage roles, configuration or read the audit log.
    for permission in ("roles:manage", "config:manage", "audit:read"):
        assert [r for r, ps in MATRIX.items() if permission in ps] == [Role.ADMIN]
    # Prices are finance's (with a second person); support can refund and give plans.
    assert [r for r, ps in MATRIX.items() if "plans:manage" in ps] == [Role.FINANCE, Role.ADMIN]
    # Deleting an account on request is support's, like the data export.
    assert [r for r, ps in MATRIX.items() if "users:delete" in ps] == [Role.SUPPORT, Role.ADMIN]


@pytest.mark.parametrize(
    ("key", "value", "expected"),
    [
        ("feature_tutor", False, False),
        ("feature_tutor", "false", False),
        ("streak_freezes_per_month", 3, 3),
        ("ai_user_daily_budget_usd", "0.25", 0.25),
        ("mobile_min_version", "1.2.3", "1.2.3"),
    ],
)
def test_runtime_values_use_the_settings_rules(key: str, value: Any, expected: Any) -> None:
    assert validate(key, value) == expected


@pytest.mark.parametrize(
    ("key", "value", "code"),
    [
        ("streak_freezes_per_month", 11, "config_value_invalid"),  # le=10
        ("ai_global_daily_budget_usd", -1, "config_value_invalid"),  # ge=0
        ("mobile_min_version", "1.2", "config_value_invalid"),  # pattern
        ("database_url", "postgresql://x", "config_key_unknown"),
        ("staff_mfa_required", False, "config_key_unknown"),
    ],
)
def test_runtime_values_are_refused_outside_the_rules(key: str, value: Any, code: str) -> None:
    with pytest.raises(AppError) as error:
        validate(key, value)
    assert error.value.code == code
    assert "staff_mfa_required" not in OVERRIDABLE


def test_the_audit_log_keeps_bodies_without_secrets() -> None:
    body = b'{"reason": "x", "password": "hunter2", "nested": {"api_key": "k", "ok": 1}}'
    assert _body(body, "application/json") == {
        "json": {
            "reason": "x",
            "password": "[redacted]",
            "nested": {"api_key": "[redacted]", "ok": 1},
        }
    }
    big = ('{"text": "' + "a" * 20_000 + '"}').encode()
    kept = _body(big, "application/json; charset=utf-8")
    assert kept is not None
    assert kept["truncated"] is True
    assert len(kept["start"]) == 16_000
    assert _body(b"", "application/json") is None
    assert _target({"role": "admin", "user_id": "5c8bca30-9bee-4b25-a581-fd14b78bcc98"}) is not None
    assert _target({"key": "feature_tutor"}) is None
