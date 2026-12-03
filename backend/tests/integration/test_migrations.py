import asyncio
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from deutschai.platform.config import Settings

pytestmark = pytest.mark.integration
BACKEND_DIR = Path(__file__).resolve().parents[2]


def _alembic_config(database_url: str) -> Config:
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option("sqlalchemy.url", database_url)
    return config


async def _fetch(database_url: str, *statements: str) -> list[tuple[object, ...]]:
    """Run statements in order, in one transaction, and return the last one's rows."""
    engine = create_async_engine(database_url)
    try:
        async with engine.begin() as conn:
            result = None
            for sql in statements:
                result = await conn.execute(text(sql))
            return [tuple(row) for row in result.all()] if result and result.returns_rows else []
    finally:
        await engine.dispose()


async def test_upgrade_creates_foundation_and_downgrade_removes_it(
    integration_settings: Settings,
) -> None:
    url = str(integration_settings.database_url)
    config = _alembic_config(url)
    # env.py calls asyncio.run(), so Alembic commands run in a worker thread with no event loop.

    await asyncio.to_thread(command.downgrade, config, "base")
    await asyncio.to_thread(command.upgrade, config, "head")

    schemas = await _fetch(url, "SELECT nspname FROM pg_namespace WHERE nspname = 'platform'")
    assert schemas == [("platform",)]
    extensions = {
        row[0]
        for row in await _fetch(
            url,
            "SELECT extname FROM pg_extension WHERE extname IN ('pgcrypto', 'pg_trgm', 'vector')",
        )
    }
    assert extensions == {"pgcrypto", "pg_trgm", "vector"}

    # The hardening helper enables Row-Level Security on a table.
    rls = await _fetch(
        url,
        "CREATE TABLE platform._harden_probe (id int)",
        "SELECT platform.harden_table('platform._harden_probe')",
        "SELECT relrowsecurity FROM pg_class WHERE oid = 'platform._harden_probe'::regclass",
    )
    assert rls == [(True,)]
    await _fetch(url, "DROP TABLE platform._harden_probe")

    await asyncio.to_thread(command.downgrade, config, "base")
    assert await _fetch(url, "SELECT 1 FROM pg_namespace WHERE nspname = 'platform'") == []

    await asyncio.to_thread(command.upgrade, config, "head")  # leave the database migrated
