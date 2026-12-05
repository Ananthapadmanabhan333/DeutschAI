"""Async SQLAlchemy engine and session management for PostgreSQL (Supabase in the cloud)."""

import uuid
from collections.abc import AsyncIterator
from typing import Annotated, Any

from fastapi import Depends, Request
from sqlalchemy import text
from sqlalchemy.engine import URL, make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from deutschai.platform.config import Settings


def engine_options(settings: Settings) -> tuple[URL, dict[str, Any]]:
    """Build the URL and engine keyword arguments.

    Behind a transaction-mode pooler (Supabase Supavisor) asyncpg must not cache prepared
    statements, and statement names must be unique per connection checkout.
    """
    url = make_url(str(settings.database_url))
    options: dict[str, Any] = {
        "pool_pre_ping": True,
        "pool_size": settings.database_pool_size,
        "max_overflow": settings.database_max_overflow,
        "connect_args": {"server_settings": {"application_name": settings.service_name}},
    }
    if settings.database_uses_transaction_pooler:
        url = url.update_query_dict({"prepared_statement_cache_size": "0"})
        options["connect_args"].update(
            {
                "statement_cache_size": 0,
                "prepared_statement_name_func": lambda: f"__asyncpg_{uuid.uuid4()}__",
            }
        )
    return url, options


class Database:
    def __init__(self, settings: Settings) -> None:
        url, options = engine_options(settings)
        self.engine: AsyncEngine = create_async_engine(url, **options)
        self.sessionmaker = async_sessionmaker(self.engine, expire_on_commit=False)

    async def ping(self) -> None:
        async with self.engine.connect() as conn:
            await conn.execute(text("SELECT 1"))

    async def dispose(self) -> None:
        await self.engine.dispose()


async def get_db_session(request: Request) -> AsyncIterator[AsyncSession]:
    """FastAPI dependency: one session per request, rolled back if the handler fails. Hooks in
    ``app.state.session_hooks`` (such as the audit log) are attached to it first."""
    database: Database = request.app.state.database
    async with database.sessionmaker() as session:
        for hook in getattr(request.app.state, "session_hooks", ()):
            await hook(session, request)
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


# Handlers that change data call ``await session.commit()`` explicitly before returning, so
# database errors surface as proper HTTP responses instead of after the response is sent.
DbSession = Annotated[AsyncSession, Depends(get_db_session)]
