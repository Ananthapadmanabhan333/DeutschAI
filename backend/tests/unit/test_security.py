"""API hardening (docs/SECURITY.md): every route needs a signed-in user except a short,
reviewed list; security headers on every response; oversized requests refused; rate limits;
production hides the API schema and docs."""

from typing import Any

import pytest
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from deutschai.main import create_app
from deutschai.modules.identity import get_current_user
from deutschai.modules.identity.dependencies import get_signed_in_user
from deutschai.modules.registry import ROUTERS
from deutschai.platform.config import Environment
from deutschai.platform.security import CSP_API, rate_limit
from tests.conftest import PAYMENTS, make_settings, make_token

# Reviewed: each is public on purpose (docs/SECURITY.md).
PUBLIC = {
    ("GET", "/v1/media/audio/{asset_id}"),  # signed, expiring links only
    ("GET", "/v1/billing/plans"),  # the public price list
    ("GET", "/v1/billing/states"),  # GST state codes
    ("POST", "/v1/billing/webhooks/{source}"),  # each provider's signature is checked
    ("GET", "/v1/app-config"),  # minimum app version and feature switches
}


# Reviewed: an uninvited learner may use these during the closed beta (docs/LAUNCH.md).
# An uninvited learner can still read their state, enter a code, and delete their account.
NOT_INVITE_GATED = {
    ("GET", "/v1/me"),
    ("POST", "/v1/me/invite"),
    ("GET", "/v1/me/deletion"),
    ("POST", "/v1/me/delete"),
}


def _uses(dependant: Dependant, *calls: object) -> bool:
    for dep in dependant.dependencies:
        if dep.call in calls:
            return True
        if _uses(dep, *calls):
            return True
    return False


def _needs_user(dependant: Dependant) -> bool:
    for dep in dependant.dependencies:
        if dep.call in (get_current_user, get_signed_in_user):
            return True
        if getattr(dep.call, "__qualname__", "").startswith("require."):
            return True
        if _needs_user(dep):
            return True
    return False


def test_every_route_needs_a_signed_in_user_unless_reviewed_as_public() -> None:
    routes = [r for router in ROUTERS for r in router.routes if isinstance(r, APIRoute)]
    assert len(routes) > 150
    public = {
        (method, r.path) for r in routes if not _needs_user(r.dependant) for method in r.methods
    }
    assert public == PUBLIC


def test_only_reviewed_routes_skip_the_invite_gate() -> None:
    routes = [r for router in ROUTERS for r in router.routes if isinstance(r, APIRoute)]
    ungated = {
        (method, r.path)
        for r in routes
        if _uses(r.dependant, get_signed_in_user) and not _uses(r.dependant, get_current_user)
        for method in r.methods
    }
    assert ungated == NOT_INVITE_GATED


def test_responses_carry_security_headers(client: TestClient) -> None:
    response = client.get("/health/live")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["content-security-policy"] == CSP_API
    assert "strict-transport-security" not in response.headers  # only staging and production
    signed_in = client.get("/v1/auth/whoami", headers={"Authorization": f"Bearer {make_token()}"})
    assert signed_in.headers["cache-control"] == "no-store"


def test_oversized_requests_are_refused_before_reading(client: TestClient) -> None:
    response = client.post(
        "/v1/analytics/events",
        content=b"x",
        headers={"content-length": str(30_000_000), "content-type": "application/json"},
    )
    assert response.status_code == 413
    assert response.json()["code"] == "request_too_large"


def _production() -> Any:
    return make_settings(
        environment=Environment.PRODUCTION,
        supabase_jwt_secret=None,
        ai_pseudonym_key="k" * 32,
        s3_access_key_id="key",
        media_signing_key="m" * 32,
        **PAYMENTS,
    )


def test_production_hides_the_schema_and_sends_hsts() -> None:
    with TestClient(create_app(_production()), raise_server_exceptions=False) as client:
        assert client.get("/openapi.json").status_code == 404
        assert client.get("/docs").status_code == 404
        live = client.get("/health/live")
        assert live.headers["strict-transport-security"].startswith("max-age=63072000")


class FakeRedis:
    def __init__(self) -> None:
        self.counts: dict[str, int] = {}

    def pipeline(self, transaction: bool = True) -> "FakeRedis":
        self._ops: list[str] = []
        return self

    async def __aenter__(self) -> "FakeRedis":
        return self

    async def __aexit__(self, *exc: object) -> None:
        return None

    def incr(self, key: str) -> None:
        self._key = key

    def expire(self, key: str, seconds: int) -> None:
        return None

    async def execute(self) -> list[int]:
        self.counts[self._key] = self.counts.get(self._key, 0) + 1
        return [self.counts[self._key], 1]


class BrokenRedis(FakeRedis):
    async def execute(self) -> list[int]:
        raise ConnectionError("down")


class _App:
    def __init__(self, redis: Any) -> None:
        self.state = type("S", (), {"redis": redis})()


class _Request:
    def __init__(self, redis: Any, token: str = "a") -> None:  # noqa: S107 - a fake
        self.app = _App(redis)
        self.headers = {"authorization": f"Bearer {token}"}
        self.client = type("C", (), {"host": "10.0.0.1"})()


async def test_rate_limits_count_per_caller_and_fail_open() -> None:
    from deutschai.platform.errors import AppError

    check = rate_limit("test", 2, 60)
    redis = FakeRedis()
    await check(_Request(redis))  # type: ignore[arg-type]
    await check(_Request(redis))  # type: ignore[arg-type]
    with pytest.raises(AppError) as refused:
        await check(_Request(redis))  # type: ignore[arg-type]
    assert (refused.value.status, refused.value.code) == (429, "rate_limited")
    assert 0 < refused.value.extra["retry_after"] <= 60
    await check(_Request(redis, token="someone else"))  # type: ignore[arg-type]
    assert not any("someone" in key or "Bearer" in key for key in redis.counts)  # hashed
    await check(_Request(BrokenRedis()))  # type: ignore[arg-type]  # allowed when Redis is down


def test_cors_never_allows_every_origin() -> None:
    from pydantic import ValidationError

    with pytest.raises(ValidationError, match=r"cannot be '\*'"):
        make_settings(cors_allowed_origins="*")
    assert make_settings(cors_allowed_origins="http://localhost:3000").cors_allowed_origins == [
        "http://localhost:3000"
    ]


def test_client_ip_from_a_trusted_edge_header() -> None:
    from deutschai.platform.security import _without_port, client_ip

    assert _without_port("198.51.100.10:46532") == "198.51.100.10"
    assert _without_port("2001:db8::1:46532") == "2001:db8::1"
    assert _without_port("[2001:db8::1]:443") == "2001:db8::1"
    assert _without_port("198.51.100.10") == "198.51.100.10"
    request = _Request(FakeRedis())
    assert client_ip(request) == "10.0.0.1"  # no header configured: uvicorn's address
    request.app.state.settings = make_settings(client_ip_header="cloudfront-viewer-address")
    request.headers["cloudfront-viewer-address"] = "198.51.100.10:46532"
    assert client_ip(request) == "198.51.100.10"
    del request.headers["cloudfront-viewer-address"]
    assert client_ip(request) == "10.0.0.1"
