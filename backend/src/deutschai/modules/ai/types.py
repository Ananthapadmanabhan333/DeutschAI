"""Provider-neutral requests, results and errors (ADR-009, SYSTEM_ARCHITECTURE 7.3).

Feature modules never see vendor types: adapters translate to and from these.
"""

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any, Literal


class Provider(StrEnum):
    OPENAI = "openai"
    GEMINI = "gemini"


@dataclass(frozen=True)
class Message:
    role: Literal["user", "assistant"]
    text: str


@dataclass(frozen=True)
class GenerateRequest:
    model: str
    system: str
    messages: tuple[Message, ...]
    # None leaves the provider default (some reasoning models accept no other value).
    temperature: float | None = None
    max_output_tokens: int = 1024
    # A JSON schema (from a Pydantic model) asks for structured output; None means free text.
    json_schema: dict[str, Any] | None = None
    schema_name: str = "output"
    # A pseudonymous ID the provider may use for abuse monitoring; never the real user ID.
    safety_id: str | None = None
    # Reasoning effort for models that think; None leaves the provider's default.
    reasoning: Literal["minimal", "low", "medium", "high"] | None = None
    # A voice name asks for speech instead of text: the system prompt is the speaking style and
    # the last user message the words to say (text-to-speech models only).
    voice: str | None = None


@dataclass(frozen=True)
class Usage:
    input_tokens: int = 0
    output_tokens: int = 0
    # Thinking tokens, billed as output by both providers; reported separately for analysis.
    reasoning_tokens: int = 0
    cached_input_tokens: int = 0

    def __add__(self, other: "Usage") -> "Usage":
        return Usage(
            self.input_tokens + other.input_tokens,
            self.output_tokens + other.output_tokens,
            self.reasoning_tokens + other.reasoning_tokens,
            self.cached_input_tokens + other.cached_input_tokens,
        )


@dataclass(frozen=True)
class GenerateResult:
    text: str
    usage: Usage
    finish_reason: str
    provider_request_id: str | None = None
    audio: bytes | None = None  # speech, for requests with a voice
    audio_mime: str | None = None


@dataclass(frozen=True)
class StreamDelta:
    text: str


@dataclass(frozen=True)
class StreamEnd:
    usage: Usage
    finish_reason: str
    provider_request_id: str | None = None


StreamEvent = StreamDelta | StreamEnd


class ErrorKind(StrEnum):
    RATE_LIMITED = "rate_limited"  # provider said 429; retry later or fall back
    TIMEOUT = "timeout"
    PROVIDER_DOWN = "provider_down"  # 5xx, connection failures
    CONTENT_BLOCKED = "content_blocked"  # safety filters refused the request or answer
    INVALID_OUTPUT = "invalid_output"  # not valid JSON or not matching the schema
    TRUNCATED = "truncated"  # stopped at max_output_tokens
    BAD_REQUEST = "bad_request"  # our request is wrong (4xx other than auth and 429)
    AUTH = "auth"  # missing or rejected key


RETRYABLE = frozenset({ErrorKind.RATE_LIMITED, ErrorKind.TIMEOUT, ErrorKind.PROVIDER_DOWN})
# Kinds that move on to the next route. Content blocks and bad requests would fail there too.
FALLBACK_ON = frozenset(
    {ErrorKind.RATE_LIMITED, ErrorKind.TIMEOUT, ErrorKind.PROVIDER_DOWN, ErrorKind.AUTH}
)


@dataclass
class ProviderError(Exception):
    kind: ErrorKind
    provider: Provider
    message: str
    status: int | None = None
    retry_after: float | None = None
    details: dict[str, Any] = field(default_factory=dict)

    def __str__(self) -> str:
        return f"{self.provider}: {self.kind} ({self.status}): {self.message}"
