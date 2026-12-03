"""The AI gateway with real PostgreSQL (call ledger) and Redis (limits, breakers).

Providers are scripted here; the real provider APIs are covered by tests/providers.
"""

import uuid
from decimal import Decimal

import pytest
from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai.limits import RedisLimits
from deutschai.modules.ai.models import AiCall, CallStatus
from deutschai.modules.ai.types import ErrorKind, Provider, ProviderError
from deutschai.modules.identity.permissions import Role
from deutschai.platform.config import Settings
from tests.integration.conftest import World
from tests.integration.content_fixtures import ok
from tests.unit.test_ai_gateway import GOOD, Scripted

pytestmark = pytest.mark.integration
ADMIN_AI = "/v1/admin/ai"


def test_ai_admin_endpoints_need_their_permissions(world: World) -> None:
    learner, finance, admin = world.user(), world.user(Role.FINANCE), world.user(Role.ADMIN)
    for path in ("/usage", "/tasks"):
        assert learner.get(ADMIN_AI + path).status_code == 403
    assert learner.post(ADMIN_AI + "/check").status_code == 403
    # Finance sees cost, but can't see routes or spend money on checks.
    assert finance.get(ADMIN_AI + "/usage").status_code == 200
    assert finance.get(ADMIN_AI + "/tasks").status_code == 403
    assert finance.post(ADMIN_AI + "/check").status_code == 403

    tasks = {t["name"]: t for t in ok(admin.get(ADMIN_AI + "/tasks"))}
    check = tasks["system.connectivity_check"]
    assert check["prompt"] == "system/connectivity_check@1"
    assert len(check["prompt_hash"]) == 16
    for route in check["routes"]:
        # The test settings have no provider keys: nothing is usable, and no key is shown.
        assert (route["key_configured"], route["usable"], route["approved_by"]) == (
            False,
            False,
            None,
        )
        assert Decimal(route["price_today"]["input_per_million_usd"]) > 0
    assert ok(admin.post(ADMIN_AI + "/check")) == []


def test_a_provider_check_runs_through_the_gateway_and_lands_in_the_ledger(world: World) -> None:
    admin = world.user(Role.ADMIN)
    gateway = world.client.app.state.ai
    down = ProviderError(ErrorKind.PROVIDER_DOWN, Provider.OPENAI, "down", 503)
    gateway.providers[Provider.GEMINI] = Scripted(Provider.GEMINI, [GOOD])
    gateway.providers[Provider.OPENAI] = Scripted(Provider.OPENAI, [down, down])
    try:
        results = {r["provider"]: r for r in ok(admin.post(ADMIN_AI + "/check"))}
    finally:
        gateway.providers.clear()

    assert results["gemini"]["ok"] is True
    assert (results["gemini"]["article"], results["gemini"]["english"]) == ("das", "house")
    assert Decimal(results["gemini"]["estimated_cost_usd"]) > 0
    assert (results["openai"]["ok"], results["openai"]["code"]) == (False, "ai_unavailable")

    async def calls(session: AsyncSession) -> list[AiCall]:
        rows = await session.scalars(select(AiCall).where(AiCall.user_id == admin.user_id))
        return list(rows.all())

    rows = world.run(calls)
    assert sorted(r.status for r in rows) == sorted(
        [CallStatus.OK, CallStatus.PROVIDER_DOWN, CallStatus.PROVIDER_DOWN]
    )
    assert {r.feature for r in rows} == {"admin.check"}
    assert all(r.prompt_version == 1 and r.request_id for r in rows)

    usage = ok(admin.get(ADMIN_AI + "/usage", params={"group_by": "status", "days": 1}))
    by_status = {r["key"]: r for r in usage["rows"]}
    assert by_status["ok"]["calls"] >= 1
    assert by_status["provider_down"]["failed"] >= 2
    assert Decimal(usage["total_estimated_cost_usd"]) > 0
    assert "estimates" in usage["note"]


async def test_redis_rate_limits_and_circuit_breakers(integration_settings: Settings) -> None:
    redis = Redis.from_url(str(integration_settings.redis_url), decode_responses=True)
    limits = RedisLimits(redis)
    user = uuid.uuid4()
    route = f"test:{uuid.uuid4()}"
    try:
        assert await limits.take_user_request(user, 2) is None
        assert await limits.take_user_request(user, 2) is None
        wait = await limits.take_user_request(user, 2)
        assert wait is not None
        assert 0 < wait <= 60

        assert not await limits.breaker_open(route)
        assert await limits.breaker_failure(route, threshold=2, open_seconds=30) is False
        await limits.breaker_success(route)  # a success resets the count
        assert await limits.breaker_failure(route, threshold=2, open_seconds=30) is False
        assert await limits.breaker_failure(route, threshold=2, open_seconds=30) is True
        assert await limits.breaker_open(route)
        assert 0 < await redis.ttl(f"ai:breaker:open:{route}") <= 30
    finally:
        await redis.delete(f"ai:breaker:open:{route}")
        await redis.aclose()
