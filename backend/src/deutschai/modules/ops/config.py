"""Runtime configuration stored by the console (docs/OPERATIONS.md, platform/runtime.py)."""

from collections.abc import Awaitable, Callable
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from deutschai.modules.ops.models import ConfigValue


def config_loader(
    sessionmaker: async_sessionmaker[AsyncSession],
) -> Callable[[], Awaitable[dict[str, Any]]]:
    """Reads every stored value, for ``RuntimeConfig`` (its own short session)."""

    async def load() -> dict[str, Any]:
        async with sessionmaker() as session:
            rows = await session.execute(select(ConfigValue.key, ConfigValue.value))
            return {key: value for key, value in rows.all()}

    return load
