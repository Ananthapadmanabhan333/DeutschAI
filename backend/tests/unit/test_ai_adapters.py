"""Provider adapters against recorded HTTP responses (no network).

These check our mapping: what we send (structured output, privacy flags, limits) and how we
read answers, usage and errors. The live provider tests (-m provider) check the real APIs.
"""

import json
from collections.abc import Callable
from typing import Any

import httpx2
import pytest

from deutschai.modules.ai.outputs import ConnectivityCheck
from deutschai.modules.ai.providers.gemini_provider import GeminiModel
from deutschai.modules.ai.providers.openai_provider import OpenAIModel
from deutschai.modules.ai.types import (
    ErrorKind,
    GenerateRequest,
    Message,
    ProviderError,
    StreamDelta,
    StreamEnd,
)

Handler = Callable[[httpx2.Request], httpx2.Response]


def _client(handler: Handler, seen: list[httpx2.Request]) -> httpx2.AsyncClient:
    def record(request: httpx2.Request) -> httpx2.Response:
        seen.append(request)
        return handler(request)

    return httpx2.AsyncClient(transport=httpx2.MockTransport(record))


def _request(**overrides: Any) -> GenerateRequest:
    values: dict[str, Any] = {
        "model": "test-model",
        "system": "You are a German dictionary.",
        "messages": (Message("user", "<noun>Haus</noun>"),),
        "max_output_tokens": 200,
        "json_schema": ConnectivityCheck.model_json_schema(),
        "schema_name": "ConnectivityCheck",
        "safety_id": "dai_abc",
    }
    values.update(overrides)
    return GenerateRequest(**values)


def _sse(*events: object) -> bytes:
    body = "".join(f"data: {json.dumps(e) if not isinstance(e, str) else e}\n\n" for e in events)
    return body.encode()


# --- OpenAI -------------------------------------------------------------------------------------

OPENAI_OK = {
    "id": "chatcmpl-1",
    "object": "chat.completion",
    "created": 1,
    "model": "test-model",
    "choices": [
        {
            "index": 0,
            "finish_reason": "stop",
            "message": {"role": "assistant", "content": '{"article":"das","english":"house"}'},
        }
    ],
    "usage": {
        "prompt_tokens": 40,
        "completion_tokens": 25,
        "total_tokens": 65,
        "completion_tokens_details": {"reasoning_tokens": 10},
        "prompt_tokens_details": {"cached_tokens": 8},
    },
}


async def test_openai_sends_strict_structured_output_and_privacy_settings() -> None:
    seen: list[httpx2.Request] = []
    model = OpenAIModel("sk-test", _client(lambda r: httpx2.Response(200, json=OPENAI_OK), seen))
    result = await model.generate(_request(reasoning="minimal"), timeout_s=5)

    assert result.text == '{"article":"das","english":"house"}'
    assert (result.usage.input_tokens, result.usage.output_tokens) == (40, 25)
    assert (result.usage.reasoning_tokens, result.usage.cached_input_tokens) == (10, 8)
    assert result.provider_request_id == "chatcmpl-1"

    sent = json.loads(seen[0].content)
    assert seen[0].url.path.endswith("/chat/completions")
    assert sent["store"] is False
    assert sent["safety_identifier"] == "dai_abc"
    assert sent["max_completion_tokens"] == 200
    assert sent["reasoning_effort"] == "minimal"
    assert "temperature" not in sent  # left to the provider unless the route sets it
    assert sent["messages"][0] == {"role": "developer", "content": "You are a German dictionary."}
    schema = sent["response_format"]["json_schema"]
    assert sent["response_format"]["type"] == "json_schema"
    assert schema["strict"] is True
    assert schema["schema"]["additionalProperties"] is False
    assert sorted(schema["schema"]["required"]) == ["article", "english"]
    await model.aclose()


@pytest.mark.parametrize(
    ("status", "body", "headers", "kind"),
    [
        (
            429,
            {"error": {"message": "slow down", "code": "rate_limit_exceeded"}},
            {"retry-after": "3"},
            ErrorKind.RATE_LIMITED,
        ),
        (429, {"error": {"message": "quota", "code": "insufficient_quota"}}, {}, ErrorKind.AUTH),
        (401, {"error": {"message": "bad key"}}, {}, ErrorKind.AUTH),
        (500, {"error": {"message": "oops"}}, {}, ErrorKind.PROVIDER_DOWN),
        (400, {"error": {"message": "bad param"}}, {}, ErrorKind.BAD_REQUEST),
    ],
)
async def test_openai_errors_are_normalised(
    status: int, body: dict[str, Any], headers: dict[str, str], kind: ErrorKind
) -> None:
    model = OpenAIModel(
        "sk-test", _client(lambda r: httpx2.Response(status, json=body, headers=headers), [])
    )
    with pytest.raises(ProviderError) as caught:
        await model.generate(_request(), timeout_s=5)
    assert caught.value.kind is kind
    if kind is ErrorKind.RATE_LIMITED:
        assert caught.value.retry_after == 3.0


@pytest.mark.parametrize(
    ("change", "kind"),
    [
        ({"finish_reason": "length"}, ErrorKind.TRUNCATED),
        ({"finish_reason": "content_filter"}, ErrorKind.CONTENT_BLOCKED),
        (
            {"message": {"role": "assistant", "content": None, "refusal": "I can't help"}},
            ErrorKind.CONTENT_BLOCKED,
        ),
    ],
)
async def test_openai_incomplete_or_refused_answers(
    change: dict[str, Any], kind: ErrorKind
) -> None:
    body = json.loads(json.dumps(OPENAI_OK))
    body["choices"][0].update(change)
    model = OpenAIModel("sk-test", _client(lambda r: httpx2.Response(200, json=body), []))
    with pytest.raises(ProviderError) as caught:
        await model.generate(_request(), timeout_s=5)
    assert caught.value.kind is kind


async def test_openai_streams_text_then_usage() -> None:
    def chunk(content: str | None, finish: str | None = None, usage: Any = None) -> dict[str, Any]:
        choices = (
            []
            if content is None and finish is None
            else [
                {
                    "index": 0,
                    "delta": {"content": content} if content else {},
                    "finish_reason": finish,
                }
            ]
        )
        return {
            "id": "chatcmpl-s",
            "object": "chat.completion.chunk",
            "created": 1,
            "model": "m",
            "choices": choices,
            "usage": usage,
        }

    body = _sse(
        chunk("Das Wetter "),
        chunk("ist schön."),
        chunk(None, "stop"),
        chunk(None, usage={"prompt_tokens": 12, "completion_tokens": 6, "total_tokens": 18}),
        "[DONE]",
    )
    seen: list[httpx2.Request] = []
    model = OpenAIModel(
        "sk-test",
        _client(
            lambda r: httpx2.Response(
                200, content=body, headers={"content-type": "text/event-stream"}
            ),
            seen,
        ),
    )
    events = [e async for e in model.stream(_request(json_schema=None), timeout_s=5)]
    assert [e.text for e in events if isinstance(e, StreamDelta)] == ["Das Wetter ", "ist schön."]
    end = events[-1]
    assert isinstance(end, StreamEnd)
    assert (end.usage.input_tokens, end.usage.output_tokens) == (12, 6)
    sent = json.loads(seen[0].content)
    assert sent["stream"] is True
    assert sent["stream_options"] == {"include_usage": True}


# --- Gemini -------------------------------------------------------------------------------------

GEMINI_OK = {
    "candidates": [
        {
            "content": {
                "role": "model",
                "parts": [{"text": '{"article":"das","english":"house"}'}],
            },
            "finishReason": "STOP",
        }
    ],
    "usageMetadata": {
        "promptTokenCount": 30,
        "candidatesTokenCount": 12,
        "thoughtsTokenCount": 20,
        "totalTokenCount": 62,
    },
    "responseId": "gem-1",
}


async def test_gemini_sends_structured_output_and_counts_thinking_as_output() -> None:
    seen: list[httpx2.Request] = []
    model = GeminiModel("key", _client(lambda r: httpx2.Response(200, json=GEMINI_OK), seen))
    result = await model.generate(_request(reasoning="minimal", temperature=0.2), timeout_s=5)

    assert result.text == '{"article":"das","english":"house"}'
    # Thinking tokens are billed as output: 12 answer + 20 thinking.
    assert (result.usage.input_tokens, result.usage.output_tokens) == (30, 32)
    assert result.usage.reasoning_tokens == 20
    assert result.provider_request_id == "gem-1"

    request = seen[0]
    assert request.url.path.endswith("/models/test-model:generateContent")
    sent = json.loads(request.content)
    config = sent["generationConfig"]
    assert config["responseMimeType"] == "application/json"
    assert config["responseJsonSchema"]["properties"]["article"]["enum"] == ["der", "die", "das"]
    assert config["maxOutputTokens"] == 200
    assert config["temperature"] == 0.2
    thinking = config["thinkingConfig"]
    # The SDK writes this field in snake case; the API accepts either spelling.
    assert thinking.get("thinkingLevel", thinking.get("thinking_level")) == "MINIMAL"
    assert sent["systemInstruction"]["parts"][0]["text"] == "You are a German dictionary."
    assert sent["contents"] == [{"role": "user", "parts": [{"text": "<noun>Haus</noun>"}]}]
    await model.aclose()


async def test_gemini_leaves_out_thought_summaries() -> None:
    body = json.loads(json.dumps(GEMINI_OK))
    body["candidates"][0]["content"]["parts"].insert(0, {"text": "Let me think", "thought": True})
    model = GeminiModel("key", _client(lambda r: httpx2.Response(200, json=body), []))
    assert (await model.generate(_request(), timeout_s=5)).text.startswith('{"article"')


@pytest.mark.parametrize(
    ("status", "body", "kind"),
    [
        (
            429,
            {"error": {"code": 429, "message": "quota", "status": "RESOURCE_EXHAUSTED"}},
            ErrorKind.RATE_LIMITED,
        ),
        (
            503,
            {"error": {"code": 503, "message": "overloaded", "status": "UNAVAILABLE"}},
            ErrorKind.PROVIDER_DOWN,
        ),
        (
            400,
            {
                "error": {
                    "code": 400,
                    "message": "API key not valid. Please pass a valid API key.",
                    "status": "INVALID_ARGUMENT",
                }
            },
            ErrorKind.AUTH,
        ),
        (
            400,
            {"error": {"code": 400, "message": "bad schema", "status": "INVALID_ARGUMENT"}},
            ErrorKind.BAD_REQUEST,
        ),
    ],
)
async def test_gemini_errors_are_normalised(
    status: int, body: dict[str, Any], kind: ErrorKind
) -> None:
    model = GeminiModel("key", _client(lambda r: httpx2.Response(status, json=body), []))
    with pytest.raises(ProviderError) as caught:
        await model.generate(_request(), timeout_s=5)
    assert caught.value.kind is kind


@pytest.mark.parametrize(
    ("change", "kind"),
    [
        ({"candidates": [{"finishReason": "SAFETY"}]}, ErrorKind.CONTENT_BLOCKED),
        (
            {"candidates": [], "promptFeedback": {"blockReason": "PROHIBITED_CONTENT"}},
            ErrorKind.CONTENT_BLOCKED,
        ),
        (
            {
                "candidates": [
                    {
                        "content": {"role": "model", "parts": [{"text": "{"}]},
                        "finishReason": "MAX_TOKENS",
                    }
                ]
            },
            ErrorKind.TRUNCATED,
        ),
    ],
)
async def test_gemini_blocked_or_cut_off_answers(change: dict[str, Any], kind: ErrorKind) -> None:
    body = {**GEMINI_OK, **change}
    model = GeminiModel("key", _client(lambda r: httpx2.Response(200, json=body), []))
    with pytest.raises(ProviderError) as caught:
        await model.generate(_request(), timeout_s=5)
    assert caught.value.kind is kind


async def test_gemini_streams_text_then_usage() -> None:
    def chunk(text: str, finish: str | None = None, usage: Any = None) -> dict[str, Any]:
        candidate: dict[str, Any] = {"content": {"role": "model", "parts": [{"text": text}]}}
        if finish:
            candidate["finishReason"] = finish
        out: dict[str, Any] = {"candidates": [candidate], "responseId": "gem-s"}
        if usage:
            out["usageMetadata"] = usage
        return out

    body = _sse(
        chunk("Das Wetter "),
        chunk(
            "ist schön.",
            "STOP",
            {"promptTokenCount": 10, "candidatesTokenCount": 5, "totalTokenCount": 15},
        ),
    )
    seen: list[httpx2.Request] = []
    model = GeminiModel(
        "key",
        _client(
            lambda r: httpx2.Response(
                200, content=body, headers={"content-type": "text/event-stream"}
            ),
            seen,
        ),
    )
    events = [e async for e in model.stream(_request(json_schema=None), timeout_s=5)]
    assert [e.text for e in events if isinstance(e, StreamDelta)] == ["Das Wetter ", "ist schön."]
    end = events[-1]
    assert isinstance(end, StreamEnd)
    assert (end.usage.input_tokens, end.usage.output_tokens, end.finish_reason) == (10, 5, "STOP")
    assert ":streamGenerateContent" in seen[0].url.path
