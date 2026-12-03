"""Google Gemini adapter (google-genai SDK, Gemini Developer API).

Only this file imports the Gemini SDK. The SDK's own retries are off: the gateway decides when
to retry and when to fall back.
"""

from collections.abc import AsyncIterator
from typing import Any

import httpx
import httpx2
from google import genai
from google.genai import errors, types

from deutschai.modules.ai.types import (
    ErrorKind,
    GenerateRequest,
    GenerateResult,
    Provider,
    ProviderError,
    StreamDelta,
    StreamEnd,
    StreamEvent,
    Usage,
)

# Finish reasons that mean the answer was withheld for safety or policy reasons.
_BLOCKED = {
    "SAFETY",
    "RECITATION",
    "BLOCKLIST",
    "PROHIBITED_CONTENT",
    "SPII",
    "MODEL_ARMOR",
    "LANGUAGE",
}
_LEVELS = {"minimal": "MINIMAL", "low": "LOW", "medium": "MEDIUM", "high": "HIGH"}


class GeminiModel:
    provider = Provider.GEMINI

    def __init__(self, api_key: str, http_client: httpx2.AsyncClient | None = None) -> None:
        options = types.HttpOptions(
            retry_options=types.HttpRetryOptions(attempts=1),
            httpx_async_client=http_client,
        )
        self._client = genai.Client(api_key=api_key, http_options=options)

    async def aclose(self) -> None:
        await self._client.aio.aclose()

    def _config(self, request: GenerateRequest, timeout_s: float) -> types.GenerateContentConfig:
        config: dict[str, Any] = {
            "system_instruction": request.system,
            "max_output_tokens": request.max_output_tokens,
            "http_options": types.HttpOptions(timeout=int(timeout_s * 1000)),
        }
        if request.temperature is not None:
            config["temperature"] = request.temperature
        if request.json_schema is not None:
            config["response_mime_type"] = "application/json"
            config["response_json_schema"] = request.json_schema
        if request.reasoning:
            config["thinking_config"] = types.ThinkingConfig(
                thinking_level=types.ThinkingLevel(_LEVELS[request.reasoning])
            )
        return types.GenerateContentConfig(**config)

    @staticmethod
    def _contents(request: GenerateRequest) -> list[types.Content]:
        return [
            types.Content(
                role="model" if m.role == "assistant" else "user",
                parts=[types.Part(text=m.text)],
            )
            for m in request.messages
        ]

    async def generate(self, request: GenerateRequest, timeout_s: float) -> GenerateResult:
        try:
            response = await self._client.aio.models.generate_content(
                model=request.model,
                contents=self._contents(request),
                config=self._config(request, timeout_s),
            )
        except Exception as exc:  # the SDK raises several unrelated types
            raise _normalise(exc) from exc
        finish = _check(response)
        return GenerateResult(
            text=_text(response),
            usage=_usage(response.usage_metadata),
            finish_reason=finish,
            provider_request_id=response.response_id,
        )

    async def stream(
        self, request: GenerateRequest, timeout_s: float
    ) -> AsyncIterator[StreamEvent]:
        usage, finish, request_id = Usage(), "STOP", None
        try:
            chunks = await self._client.aio.models.generate_content_stream(
                model=request.model,
                contents=self._contents(request),
                config=self._config(request, timeout_s),
            )
            async for chunk in chunks:
                request_id = chunk.response_id or request_id
                if chunk.usage_metadata is not None:
                    usage = _usage(chunk.usage_metadata)
                finish = _check(chunk, final=False) or finish
                text = _text(chunk)
                if text:
                    yield StreamDelta(text)
        except ProviderError:
            raise
        except Exception as exc:
            raise _normalise(exc) from exc
        if finish == "MAX_TOKENS":
            raise ProviderError(
                ErrorKind.TRUNCATED, Provider.GEMINI, "The answer reached max_output_tokens"
            )
        yield StreamEnd(usage=usage, finish_reason=finish, provider_request_id=request_id)


def _text(response: types.GenerateContentResponse) -> str:
    """The answer's text, without thought summaries."""
    if not response.candidates:
        return ""
    content = response.candidates[0].content
    if content is None or not content.parts:
        return ""
    return "".join(part.text for part in content.parts if part.text and not part.thought)


def _check(response: types.GenerateContentResponse, *, final: bool = True) -> str:
    feedback = response.prompt_feedback
    if feedback is not None and feedback.block_reason is not None:
        raise ProviderError(
            ErrorKind.CONTENT_BLOCKED,
            Provider.GEMINI,
            f"The request was blocked: {feedback.block_reason.value}",
        )
    if not response.candidates:
        if final:
            raise ProviderError(ErrorKind.INVALID_OUTPUT, Provider.GEMINI, "No candidates")
        return ""
    reason = response.candidates[0].finish_reason
    name = reason.value if reason is not None else ""
    if name in _BLOCKED:
        raise ProviderError(
            ErrorKind.CONTENT_BLOCKED, Provider.GEMINI, f"The answer was blocked: {name}"
        )
    if final and name == "MAX_TOKENS":
        raise ProviderError(
            ErrorKind.TRUNCATED, Provider.GEMINI, "The answer reached max_output_tokens"
        )
    return name or ("STOP" if final else "")


def _usage(meta: types.GenerateContentResponseUsageMetadata | None) -> Usage:
    if meta is None:
        return Usage()
    thoughts = meta.thoughts_token_count or 0
    return Usage(
        input_tokens=meta.prompt_token_count or 0,
        # Thinking tokens are billed as output but reported apart from candidates.
        output_tokens=(meta.candidates_token_count or 0) + thoughts,
        reasoning_tokens=thoughts,
        cached_input_tokens=meta.cached_content_token_count or 0,
    )


def _normalise(exc: Exception) -> ProviderError:
    provider = Provider.GEMINI
    if isinstance(exc, errors.APIError):
        status = exc.code
        message = f"{exc.status or ''} {exc.message or ''}".strip()
        if status == 429:
            return ProviderError(ErrorKind.RATE_LIMITED, provider, message, status)
        if status in (401, 403) or "API key" in message:
            return ProviderError(ErrorKind.AUTH, provider, message, status)
        if isinstance(exc, errors.ServerError) or (status or 0) >= 500:
            return ProviderError(ErrorKind.PROVIDER_DOWN, provider, message, status)
        return ProviderError(ErrorKind.BAD_REQUEST, provider, message, status)
    if isinstance(exc, httpx.TimeoutException | httpx2.TimeoutException | TimeoutError):
        return ProviderError(ErrorKind.TIMEOUT, provider, "The request timed out")
    if isinstance(exc, httpx.TransportError | httpx2.TransportError | ConnectionError):
        return ProviderError(ErrorKind.PROVIDER_DOWN, provider, "Could not reach Gemini")
    return ProviderError(ErrorKind.PROVIDER_DOWN, provider, type(exc).__name__)
