"""Live tests against the real provider APIs (pytest -m provider).

They run only for providers whose key is set (DEUTSCHAI_GEMINI_API_KEY,
DEUTSCHAI_OPENAI_API_KEY) and are skipped, not faked, otherwise. Each run costs a fraction of a
cent. They check that our adapters still match the APIs: structured output that validates, a
small German fact answered correctly, streaming, token usage and cost, and error mapping.
"""

import uuid
from decimal import Decimal

import pytest

from deutschai.modules.ai import build_providers
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext, TaskResult
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.models import CallStatus
from deutschai.modules.ai.outputs import ConnectivityCheck
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.ai.types import ErrorKind, GenerateRequest, Message, Provider, ProviderError
from deutschai.platform.config import Settings

pytestmark = pytest.mark.provider


def _settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # from the environment / backend/.env


def _route_index(task_name: str, provider: Provider) -> int:
    task = Catalog.load().task(task_name)
    return next(i for i, r in enumerate(task.routes) if r.provider is provider)


@pytest.fixture(params=[Provider.GEMINI, Provider.OPENAI], ids=lambda p: p.value)
async def live(request: pytest.FixtureRequest):  # type: ignore[no-untyped-def]
    provider: Provider = request.param
    settings = _settings()
    providers = build_providers(settings)
    if provider not in providers:
        pytest.skip(f"no {provider.value} key (DEUTSCHAI_{provider.value.upper()}_API_KEY)")
    ledger = MemoryLedger()
    gateway = AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers={provider: providers[provider]},
        limits=MemoryLimits(),
        ledger=ledger,
    )
    yield provider, gateway, ledger
    await gateway.aclose()


CTX = CallContext(feature="test.providers", user_id=uuid.uuid4(), request_id="provider-test")


@pytest.mark.parametrize(
    ("noun", "article", "english"),
    [
        ("Haus", "das", {"house", "home"}),
        ("Zeitung", "die", {"newspaper", "paper"}),
        ("Tisch", "der", {"table", "desk"}),
    ],
)
async def test_structured_output_validates_and_is_right(
    live: tuple[Provider, AIGateway, MemoryLedger], noun: str, article: str, english: set[str]
) -> None:
    provider, gateway, ledger = live
    index = _route_index("system.connectivity_check", provider)
    result = await gateway.run("system.connectivity_check", {"noun": noun}, CTX, only_route=index)
    assert isinstance(result.output, ConnectivityCheck)
    assert result.output.article == article
    assert result.output.english.strip().lower() in english
    assert result.usage.input_tokens > 0
    assert result.usage.output_tokens > 0
    assert result.estimated_cost_usd > Decimal(0)
    assert ledger.calls[-1].status is CallStatus.OK


async def test_streaming_delivers_text_then_usage(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    # Only the provider under test is configured, so the stream can only come from it.
    parts: list[str] = []
    result: TaskResult | None = None
    async for item in gateway.stream(
        "system.stream_check", {"level": "A1", "topic": "das Wetter"}, CTX
    ):
        if isinstance(item, str):
            parts.append(item)
        else:
            result = item
    assert result is not None
    assert result.provider is provider
    assert "".join(parts).strip()
    assert "".join(parts) == result.text
    assert result.usage.output_tokens > 0
    assert result.estimated_cost_usd > 0


async def test_an_unknown_model_is_a_bad_request(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    request = GenerateRequest(
        model="deutschai-no-such-model",
        system="Say hi.",
        messages=(Message("user", "Hi"),),
        max_output_tokens=16,
    )
    with pytest.raises(ProviderError) as caught:
        await gateway.providers[provider].generate(request, timeout_s=20)
    assert caught.value.kind in (ErrorKind.BAD_REQUEST, ErrorKind.AUTH)


async def test_a_wrong_key_is_an_auth_error() -> None:
    settings = _settings()
    present = build_providers(settings)
    if not present:
        pytest.skip("no provider key configured")
    from deutschai.modules.ai.providers.gemini_provider import GeminiModel
    from deutschai.modules.ai.providers.openai_provider import OpenAIModel

    adapters = {Provider.GEMINI: GeminiModel, Provider.OPENAI: OpenAIModel}
    for provider in present:
        model = adapters[provider]("deutschai-invalid-key-for-testing")
        task = Catalog.load().task("system.connectivity_check")
        route = next(r for r in task.routes if r.provider is provider)
        request = GenerateRequest(
            model=route.model,
            system="Say hi.",
            messages=(Message("user", "Hi"),),
            max_output_tokens=16,
        )
        with pytest.raises(ProviderError) as caught:
            await model.generate(request, timeout_s=20)
        assert caught.value.kind is ErrorKind.AUTH, caught.value
        await model.aclose()
