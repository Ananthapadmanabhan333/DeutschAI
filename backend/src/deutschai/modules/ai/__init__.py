"""The AI gateway module (ADR-009). Other modules use only what is exported here."""

from typing import Annotated

from fastapi import Depends, Request
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext, TaskResult
from deutschai.modules.ai.ledger import DbLedger
from deutschai.modules.ai.limits import RedisLimits
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.ai.providers.base import TextModel
from deutschai.modules.ai.types import Provider
from deutschai.platform.config import Settings

__all__ = ["AI", "AIGateway", "CallContext", "TaskResult", "build_gateway", "get_ai"]


def build_providers(settings: Settings) -> dict[Provider, TextModel]:
    """One adapter per provider that has a key. Keys are read only here, on the server."""
    providers: dict[Provider, TextModel] = {}
    if settings.gemini_api_key:
        from deutschai.modules.ai.providers.gemini_provider import GeminiModel

        providers[Provider.GEMINI] = GeminiModel(settings.gemini_api_key.get_secret_value())
    if settings.openai_api_key:
        from deutschai.modules.ai.providers.openai_provider import OpenAIModel

        providers[Provider.OPENAI] = OpenAIModel(settings.openai_api_key.get_secret_value())
    return providers


def build_gateway(
    settings: Settings, sessionmaker: async_sessionmaker[AsyncSession], redis: Redis
) -> AIGateway:
    return AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=RedisLimits(redis),
        ledger=DbLedger(sessionmaker),
    )


def get_ai(request: Request) -> AIGateway:
    gateway: AIGateway = request.app.state.ai
    return gateway


AI = Annotated[AIGateway, Depends(get_ai)]
