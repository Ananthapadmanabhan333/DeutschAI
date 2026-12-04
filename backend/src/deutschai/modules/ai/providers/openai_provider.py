"""OpenAI adapter (Chat Completions with JSON-schema structured output).

Only this file imports the OpenAI SDK. The SDK's own retries are off: the gateway decides
when to retry and when to fall back.
"""

from collections.abc import AsyncIterator
from typing import Any

import httpx2
import openai
from openai import AsyncOpenAI

from deutschai.modules.ai.providers.schema import strict_json_schema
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


class OpenAIModel:
    provider = Provider.OPENAI

    def __init__(self, api_key: str, http_client: httpx2.AsyncClient | None = None) -> None:
        self._client = AsyncOpenAI(api_key=api_key, max_retries=0, http_client=http_client)

    async def aclose(self) -> None:
        await self._client.close()

    def _params(self, request: GenerateRequest) -> dict[str, Any]:
        messages: list[dict[str, str]] = [{"role": "developer", "content": request.system}]
        messages += [{"role": m.role, "content": m.text} for m in request.messages]
        params: dict[str, Any] = {
            "model": request.model,
            "messages": messages,
            "max_completion_tokens": request.max_output_tokens,
            # Don't keep the conversation on OpenAI's side (stored completions are opt-in).
            "store": False,
        }
        if request.temperature is not None:
            params["temperature"] = request.temperature
        if request.safety_id:
            params["safety_identifier"] = request.safety_id
        if request.reasoning:
            params["reasoning_effort"] = request.reasoning
        if request.json_schema is not None:
            params["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": request.schema_name,
                    "schema": strict_json_schema(request.json_schema),
                    "strict": True,
                },
            }
        return params

    async def generate(self, request: GenerateRequest, timeout_s: float) -> GenerateResult:
        if request.voice:
            # Not built: no OpenAI key exists to test speech output against.
            raise ProviderError(
                ErrorKind.BAD_REQUEST, Provider.OPENAI, "Speech output is not supported"
            )
        try:
            completion = await self._client.chat.completions.create(
                **self._params(request), timeout=timeout_s
            )
        except openai.OpenAIError as exc:
            raise _normalise(exc) from exc
        if not completion.choices:
            raise ProviderError(ErrorKind.INVALID_OUTPUT, self.provider, "No choices returned")
        choice = completion.choices[0]
        if getattr(choice.message, "refusal", None):
            raise ProviderError(
                ErrorKind.CONTENT_BLOCKED, self.provider, "The model refused the request"
            )
        _check_finish(choice.finish_reason)
        return GenerateResult(
            text=choice.message.content or "",
            usage=_usage(completion.usage),
            finish_reason=choice.finish_reason or "stop",
            provider_request_id=completion.id,
        )

    async def stream(
        self, request: GenerateRequest, timeout_s: float
    ) -> AsyncIterator[StreamEvent]:
        try:
            chunks = await self._client.chat.completions.create(
                **self._params(request),
                stream=True,
                stream_options={"include_usage": True},
                timeout=timeout_s,
            )
            usage, finish, request_id = Usage(), "stop", None
            async for chunk in chunks:
                request_id = chunk.id or request_id
                if chunk.usage is not None:
                    usage = _usage(chunk.usage)
                for choice in chunk.choices:
                    if choice.delta and choice.delta.content:
                        yield StreamDelta(choice.delta.content)
                    if choice.finish_reason:
                        finish = choice.finish_reason
        except openai.OpenAIError as exc:
            raise _normalise(exc) from exc
        _check_finish(finish)
        yield StreamEnd(usage=usage, finish_reason=finish, provider_request_id=request_id)


def _check_finish(reason: str | None) -> None:
    if reason == "length":
        raise ProviderError(
            ErrorKind.TRUNCATED, Provider.OPENAI, "The answer reached max_output_tokens"
        )
    if reason == "content_filter":
        raise ProviderError(
            ErrorKind.CONTENT_BLOCKED, Provider.OPENAI, "The answer was blocked by a filter"
        )


def _usage(raw: Any) -> Usage:
    if raw is None:
        return Usage()
    completion_details = getattr(raw, "completion_tokens_details", None)
    prompt_details = getattr(raw, "prompt_tokens_details", None)
    return Usage(
        input_tokens=raw.prompt_tokens or 0,
        # completion_tokens already includes reasoning tokens (both billed as output).
        output_tokens=raw.completion_tokens or 0,
        reasoning_tokens=getattr(completion_details, "reasoning_tokens", 0) or 0,
        cached_input_tokens=getattr(prompt_details, "cached_tokens", 0) or 0,
    )


def _normalise(exc: openai.OpenAIError) -> ProviderError:
    provider = Provider.OPENAI
    if isinstance(exc, openai.APITimeoutError):
        return ProviderError(ErrorKind.TIMEOUT, provider, "The request timed out")
    if isinstance(exc, openai.APIConnectionError):
        return ProviderError(ErrorKind.PROVIDER_DOWN, provider, "Could not reach OpenAI")
    if isinstance(exc, openai.APIStatusError):
        status = exc.status_code
        message = _message(exc)
        if status == 429:
            retry_after = _retry_after(exc.response.headers.get("retry-after"))
            # "insufficient_quota" also arrives as 429 but retrying won't help.
            kind = ErrorKind.AUTH if "insufficient_quota" in message else ErrorKind.RATE_LIMITED
            return ProviderError(kind, provider, message, status, retry_after)
        if status in (401, 403):
            return ProviderError(ErrorKind.AUTH, provider, message, status)
        if status >= 500:
            return ProviderError(ErrorKind.PROVIDER_DOWN, provider, message, status)
        return ProviderError(ErrorKind.BAD_REQUEST, provider, message, status)
    return ProviderError(ErrorKind.PROVIDER_DOWN, provider, type(exc).__name__)


def _message(exc: openai.APIStatusError) -> str:
    body = exc.body if isinstance(exc.body, dict) else {}
    error = body.get("error", body) if isinstance(body, dict) else {}
    code = error.get("code") if isinstance(error, dict) else None
    text = error.get("message") if isinstance(error, dict) else None
    return " ".join(str(part) for part in (code, text) if part) or exc.message


def _retry_after(value: str | None) -> float | None:
    try:
        return float(value) if value else None
    except ValueError:
        return None
