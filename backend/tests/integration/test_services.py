import uuid

import pytest
from fastapi.testclient import TestClient

from deutschai.main import create_app
from deutschai.platform.config import Settings
from deutschai.platform.db import Database
from deutschai.platform.redis import create_redis, ping_redis

pytestmark = pytest.mark.integration


def test_ready_is_ok_with_real_postgres_and_redis(integration_settings: Settings) -> None:
    with TestClient(create_app(integration_settings)) as client:
        response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "checks": {"postgres": "ok", "redis": "ok"}}


async def test_database_round_trip(integration_settings: Settings) -> None:
    from sqlalchemy import text

    database = Database(integration_settings)
    try:
        await database.ping()
        async with database.sessionmaker() as session:
            value = (await session.execute(text("SELECT 40 + 2"))).scalar_one()
        assert value == 42
    finally:
        await database.dispose()


async def test_redis_round_trip(integration_settings: Settings) -> None:
    client = create_redis(integration_settings)
    key = f"test:{uuid.uuid4()}"
    try:
        await ping_redis(client)
        await client.set(key, "ok", ex=10)
        assert await client.get(key) == "ok"
    finally:
        await client.delete(key)
        await client.aclose()
