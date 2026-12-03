"""The text capability every provider adapter implements (ADR-009).

Speech, moderation and embeddings get their own interfaces when the features that need them
are built; they are not stubbed here.
"""

from collections.abc import AsyncIterator
from typing import Protocol

from deutschai.modules.ai.types import GenerateRequest, GenerateResult, Provider, StreamEvent


class TextModel(Protocol):
    provider: Provider

    async def generate(self, request: GenerateRequest, timeout_s: float) -> GenerateResult:
        """One complete answer. Raises ProviderError with a normalised kind."""
        ...

    def stream(self, request: GenerateRequest, timeout_s: float) -> AsyncIterator[StreamEvent]:
        """Text deltas, then exactly one StreamEnd with the usage."""
        ...

    async def aclose(self) -> None: ...
