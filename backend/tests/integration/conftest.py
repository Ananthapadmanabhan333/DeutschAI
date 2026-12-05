"""Integration tests run against real PostgreSQL and Redis.

Start them with:  docker compose -f infrastructure/docker/compose.yaml up -d postgres redis
and set DEUTSCHAI_TEST_DATABASE_URL / DEUTSCHAI_TEST_REDIS_URL (see backend/.env.example).
Without those variables the tests are skipped, never faked.
"""

import asyncio
import os
import uuid
from collections.abc import Awaitable, Callable, Iterator
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from httpx import Response
from sqlalchemy import pool, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from deutschai.main import create_app
from deutschai.modules.identity.permissions import Role
from deutschai.modules.identity.repository import IdentityRepository
from deutschai.modules.registry import SCHEMAS
from deutschai.platform.config import Settings
from tests.conftest import make_settings, make_token

BACKEND_DIR = Path(__file__).resolve().parents[2]


def _urls() -> tuple[str, str] | None:
    database_url = os.getenv("DEUTSCHAI_TEST_DATABASE_URL")
    redis_url = os.getenv("DEUTSCHAI_TEST_REDIS_URL")
    return (database_url, redis_url) if database_url and redis_url else None


@pytest.fixture
def integration_settings() -> Settings:
    urls = _urls()
    if urls is None:
        pytest.skip("DEUTSCHAI_TEST_DATABASE_URL and DEUTSCHAI_TEST_REDIS_URL are not set")
    return make_settings(database_url=urls[0], redis_url=urls[1])


@pytest.fixture(scope="session")
def migrated_database() -> str:
    """Bring the test database to the latest migration once per run."""
    urls = _urls()
    if urls is None:
        pytest.skip("DEUTSCHAI_TEST_DATABASE_URL and DEUTSCHAI_TEST_REDIS_URL are not set")
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option("sqlalchemy.url", urls[0])
    command.upgrade(config, "head")
    return urls[0]


def run_db[T](database_url: str, work: Callable[[AsyncSession], Awaitable[T]]) -> T:
    """Run async database work from a synchronous test, committing at the end."""

    async def main() -> T:
        engine = create_async_engine(database_url, poolclass=pool.NullPool)
        try:
            async with AsyncSession(engine, expire_on_commit=False) as session:
                result = await work(session)
                await session.commit()
                return result
        finally:
            await engine.dispose()

    return asyncio.run(main())


@pytest.fixture
def db(migrated_database: str, integration_settings: Settings) -> str:
    """A migrated, empty database for each test. The audit log can't be emptied (its triggers
    refuse it, by design), so tests find their own events by actor or target."""

    async def wipe(session: AsyncSession) -> None:
        tables = await session.scalars(
            text(
                "SELECT format('%I.%I', schemaname, tablename) FROM pg_tables "
                "WHERE schemaname = ANY(:s) AND NOT (schemaname = 'ops' AND tablename = "
                "'audit_events')"
            ),
            {"s": list(SCHEMAS)},
        )
        names = ", ".join(tables.all())
        if names:
            await session.execute(text(f"TRUNCATE {names} CASCADE"))

    run_db(migrated_database, wipe)
    return migrated_database


class Actor:
    """A signed-in user making API calls."""

    def __init__(self, client: TestClient, user_id: uuid.UUID) -> None:
        self.client = client
        self.user_id = user_id
        self.headers = {"Authorization": f"Bearer {make_token(sub=str(user_id))}"}

    def request(self, method: str, path: str, **kwargs: Any) -> Response:
        return self.client.request(method, path, headers=self.headers, **kwargs)

    def get(self, path: str, **kwargs: Any) -> Response:
        return self.request("GET", path, **kwargs)

    def post(self, path: str, **kwargs: Any) -> Response:
        return self.request("POST", path, **kwargs)

    def put(self, path: str, **kwargs: Any) -> Response:
        return self.request("PUT", path, **kwargs)

    def patch(self, path: str, **kwargs: Any) -> Response:
        return self.request("PATCH", path, **kwargs)

    def delete(self, path: str, **kwargs: Any) -> Response:
        return self.request("DELETE", path, **kwargs)


class World:
    """Test client plus helpers to create users with roles."""

    def __init__(self, client: TestClient, database_url: str) -> None:
        self.client = client
        self.database_url = database_url

    def user(self, *roles: Role) -> Actor:
        user_id = uuid.uuid4()

        async def setup(session: AsyncSession) -> None:
            repo = IdentityRepository(session)
            await repo.ensure_user(user_id)
            for role in roles:
                await repo.grant_role(user_id, role, granted_by=None)

        run_db(self.database_url, setup)
        return Actor(self.client, user_id)

    def run[T](self, work: Callable[[AsyncSession], Awaitable[T]]) -> T:
        return run_db(self.database_url, work)


@pytest.fixture
def world(db: str, integration_settings: Settings) -> Iterator[World]:
    with TestClient(create_app(integration_settings)) as client:
        yield World(client, db)
