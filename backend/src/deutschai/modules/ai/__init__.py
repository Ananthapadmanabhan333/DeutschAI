"""The AI gateway module (ADR-009). Other modules use only what is exported here."""

from typing import Annotated

from fastapi import Depends, Request
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext, TaskResult
from deutschai.modules.ai.ledger import DbLedger
from deutschai.modules.ai.limits import MemoryLimits, RedisLimits
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.ai.providers.base import TextModel
from deutschai.modules.ai.speech import SpeechError, SpeechRecognizer, Transcript, probe_audio
from deutschai.modules.ai.types import Provider
from deutschai.platform.config import Settings

__all__ = [
    "AI",
    "AIGateway",
    "CallContext",
    "Recognizer",
    "SpeechError",
    "SpeechRecognizer",
    "TaskResult",
    "Transcript",
    "build_gateway",
    "build_speech_recognizer",
    "get_ai",
    "get_speech_recognizer",
    "probe_audio",
]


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
    settings: Settings, sessionmaker: async_sessionmaker[AsyncSession], redis: Redis | None
) -> AIGateway:
    return AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=RedisLimits(redis) if redis is not None else MemoryLimits(),
        ledger=DbLedger(sessionmaker),
    )


def get_ai(request: Request) -> AIGateway:
    gateway: AIGateway = request.app.state.ai
    return gateway


AI = Annotated[AIGateway, Depends(get_ai)]


def build_speech_recognizer(settings: Settings) -> SpeechRecognizer:
    from deutschai.modules.ai.providers.whisper_stt import WhisperRecognizer

    return WhisperRecognizer(
        settings.speech_whisper_model,
        settings.speech_whisper_dir,
        settings.speech_whisper_device,
        settings.speech_whisper_compute_type,
        settings.speech_whisper_prompt,
    )


def get_speech_recognizer(request: Request) -> SpeechRecognizer:
    recognizer: SpeechRecognizer = request.app.state.speech_recognizer
    return recognizer


Recognizer = Annotated[SpeechRecognizer, Depends(get_speech_recognizer)]
