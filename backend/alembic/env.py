"""Alembic environment: async migrations for the application schemas.

Alembic owns the application schemas only (ADR-023). Supabase-managed schemas (auth, storage,
realtime, extensions) are never created or altered here.
"""

import asyncio

from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine

from deutschai.modules.registry import SCHEMAS  # also registers every module's models
from deutschai.platform.config import Settings
from deutschai.platform.logging import configure_logging
from deutschai.platform.models import Base

APPLICATION_SCHEMAS = {"platform", *SCHEMAS}
config = context.config
target_metadata = Base.metadata


def _database_url() -> str:
    override = config.get_main_option("sqlalchemy.url")
    if override:
        return override
    settings = Settings()  # type: ignore[call-arg]
    return str(settings.database_url)


def _configure_logging() -> None:
    settings = Settings()  # type: ignore[call-arg]
    configure_logging(
        service="deutschai-migrations",
        environment=settings.environment.value,
        level="INFO",
        fmt=settings.log_format,
    )


def _include_object(obj: object, name: str | None, type_: str, *_: object) -> bool:
    if type_ == "table":
        schema = getattr(obj, "schema", None)
        return schema in APPLICATION_SCHEMAS
    return True


def _configure(connection: Connection | None = None, url: str | None = None) -> None:
    context.configure(
        connection=connection,
        url=url,
        target_metadata=target_metadata,
        include_schemas=True,
        include_object=_include_object,
        compare_type=True,
        transaction_per_migration=True,
    )


def run_migrations_offline() -> None:
    """Emit SQL to stdout instead of connecting (alembic upgrade head --sql)."""
    _configure(url=_database_url())
    with context.begin_transaction():
        context.run_migrations()


def _run_sync(connection: Connection) -> None:
    # Do not execute statements here: that would auto-begin a transaction, Alembic would then
    # treat it as caller-owned and never commit. Session settings go in connect_args instead.
    _configure(connection=connection)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    # A direct (session-mode) connection is used for migrations, never the transaction pooler.
    engine = create_async_engine(
        _database_url(),
        poolclass=pool.NullPool,
        # Fail fast instead of queueing behind long-running locks (expand-contract, ADR-023).
        connect_args={"server_settings": {"lock_timeout": "5s"}},
    )
    async with engine.connect() as connection:
        await connection.run_sync(_run_sync)
    await engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    if not config.get_main_option("sqlalchemy.url"):
        _configure_logging()
    asyncio.run(run_migrations_online())
