"""The AI gateway: the only way feature modules use language models (SYSTEM_ARCHITECTURE 7).

    result = await gateway.run("writing.explain", {"text": ...}, CallContext(feature="writing",
                               user_id=user.id, request_id=...))

For each task it: checks the learner's request rate and the daily spend limits; renders the
task's versioned prompt; strips contact and payment details from the learner text; then tries
the task's routes in order, with a timeout per call, retries with backoff for transient errors,
one repair attempt for invalid structured output, circuit breakers, and fallback to the next
route. Every provider attempt is written to the ``ai.calls`` ledger with its tokens, estimated
cost and latency, but never the text.

Educational logic (what to ask, how to use the answer) stays in the feature modules.
"""

import asyncio
import random
import re
import time
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable, Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ValidationError

from deutschai.modules.ai.catalog import Catalog, Route, Task
from deutschai.modules.ai.ledger import Ledger, start_of_utc_day
from deutschai.modules.ai.limits import Limits
from deutschai.modules.ai.models import AiCall, CallStatus
from deutschai.modules.ai.outputs import OUTPUT_MODELS
from deutschai.modules.ai.privacy import looks_like_injection, pseudonym, redact
from deutschai.modules.ai.prompts import PromptRegistry, PromptVariableError, RenderedPrompt
from deutschai.modules.ai.providers.base import TextModel
from deutschai.modules.ai.types import (
    RETRYABLE,
    ErrorKind,
    GenerateRequest,
    GenerateResult,
    Message,
    Provider,
    ProviderError,
    StreamDelta,
    StreamEnd,
    Usage,
)
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.ai")

# Errors after which the next route is tried. A blocked request stops: shopping a learner's
# text around providers until one accepts it is not what a safety block is for.
_FALLBACK = frozenset(ErrorKind) - {ErrorKind.CONTENT_BLOCKED}
_BREAKER = frozenset({ErrorKind.RATE_LIMITED, ErrorKind.TIMEOUT, ErrorKind.PROVIDER_DOWN})
_MAX_BACKOFF = 10.0
_FENCE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL)


@dataclass(frozen=True)
class CallContext:
    """Who asked, for what. ``feature`` names the product feature for cost reporting."""

    feature: str
    user_id: uuid.UUID | None = None
    request_id: str | None = None


@dataclass(frozen=True)
class TaskResult:
    task: str
    text: str
    output: BaseModel | None
    provider: Provider
    model: str
    prompt_id: str
    prompt_version: int
    usage: Usage
    estimated_cost_usd: Decimal
    latency_ms: int
    route_index: int
    attempts: int
    approved_route: bool
    audio: bytes | None = None  # speech tasks (tasks.yaml ``voice``)
    audio_mime: str | None = None


class _Attempts:
    """Collects the ledger rows of one task run."""

    def __init__(self, task: Task, prompt: RenderedPrompt, ctx: CallContext, meta: dict[str, Any]):
        self.task, self.prompt, self.ctx, self.meta = task, prompt, ctx, meta
        self.rows: list[AiCall] = []

    def add(
        self,
        route_index: int,
        route: Route,
        attempt: int,
        status: CallStatus,
        *,
        usage: Usage = Usage(),  # noqa: B008 (immutable)
        cost: Decimal = Decimal(0),
        latency_ms: int = 0,
        error: str | None = None,
        provider_request_id: str | None = None,
        streamed: bool = False,
    ) -> None:
        self.rows.append(
            AiCall(
                user_id=self.ctx.user_id,
                request_id=self.ctx.request_id,
                feature=self.ctx.feature,
                task=self.task.name,
                prompt_id=self.prompt.id,
                prompt_version=self.prompt.version,
                prompt_hash=self.prompt.hash,
                provider=route.provider,
                model=route.model,
                route_index=route_index,
                attempt=attempt,
                approved_route=route.approved_by is not None,
                streamed=streamed,
                status=status,
                error=error[:300] if error else None,
                input_tokens=usage.input_tokens,
                output_tokens=usage.output_tokens,
                reasoning_tokens=usage.reasoning_tokens,
                cached_input_tokens=usage.cached_input_tokens,
                estimated_cost_usd=cost,
                latency_ms=latency_ms,
                provider_request_id=provider_request_id,
                redactions=self.meta["redactions"],
                injection_suspected=self.meta["injection"],
            )
        )


class AIGateway:
    def __init__(
        self,
        *,
        settings: Settings,
        catalog: Catalog,
        prompts: PromptRegistry,
        providers: Mapping[Provider, TextModel],
        limits: Limits,
        ledger: Ledger,
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
        timeout_margin_s: float = 2.0,
    ) -> None:
        self.settings = settings
        # Set by the app to read spending limits changed in the console (platform/runtime.py).
        self.current_settings: Callable[[], Awaitable[Settings]] | None = None
        self.catalog = catalog
        self.prompts = prompts
        self.providers = dict(providers)
        self.limits = limits
        self.ledger = ledger
        self._sleep = sleep
        self._now = now
        # The SDKs enforce each route's timeout; this margin is the gateway's own backstop.
        self._margin = timeout_margin_s
        key = settings.ai_pseudonym_key
        # Staging and production refuse to start without a key (Settings); this default only
        # ever applies to local development and tests.
        self._pseudonym_key = (key.get_secret_value() if key else "local-development-only").encode()
        for task in catalog.tasks.values():
            prompts.get(task.prompt_id, task.prompt_version)  # fails at startup if missing
            if task.output and task.output not in OUTPUT_MODELS:
                raise ValueError(f"{task.name}: unknown output model {task.output}")

    async def aclose(self) -> None:
        for provider in self.providers.values():
            await provider.aclose()

    # --- configuration --------------------------------------------------------------------

    def routes(self, task: Task, *, include_unapproved: bool = False) -> list[tuple[int, Route]]:
        """The routes this server can use for a task: provider key present and, unless
        allowed, approved by an evaluation run."""
        allow = include_unapproved or self.settings.ai_unapproved_routes_allowed
        return [
            (i, r)
            for i, r in enumerate(task.routes)
            if r.provider in self.providers and (r.approved_by is not None or allow)
        ]

    # --- entry points ---------------------------------------------------------------------

    async def run(
        self,
        task_name: str,
        variables: dict[str, str],
        ctx: CallContext,
        *,
        only_route: int | None = None,
        history: Sequence[Message] = (),
    ) -> TaskResult:
        """A complete answer: structured (validated against the task's output model) or text.

        ``history`` holds earlier turns of a conversation, oldest first, for tasks that accept
        it; the rendered prompt becomes the newest user turn.
        """
        task = self.catalog.task(task_name)
        if task.stream:
            raise ValueError(f"{task_name} is a streamed task; use stream()")
        routes = self._usable_routes(task, only_route)
        prompt, meta = self._prepare(task, variables, history)
        await self._check_limits(ctx)
        attempts = _Attempts(task, prompt, ctx, meta)
        try:
            return await self._run_routes(task, prompt, routes, ctx, attempts)
        finally:
            await self._record(attempts)

    async def stream(
        self,
        task_name: str,
        variables: dict[str, str],
        ctx: CallContext,
        *,
        history: Sequence[Message] = (),
    ) -> AsyncIterator[str | TaskResult]:
        """Text as it is generated, then one TaskResult. Falls back to the next route only
        before the first text arrives; an interruption after that is reported, not hidden."""
        task = self.catalog.task(task_name)
        if not task.stream:
            raise ValueError(f"{task_name} is not a streamed task; use run()")
        routes = self._usable_routes(task, None)
        prompt, meta = self._prepare(task, variables, history)
        await self._check_limits(ctx)
        attempts = _Attempts(task, prompt, ctx, meta)
        try:
            async for item in self._stream_routes(task, prompt, routes, ctx, attempts):
                yield item
        finally:
            await self._record(attempts)

    # --- preparation ----------------------------------------------------------------------

    def _usable_routes(self, task: Task, only_route: int | None) -> list[tuple[int, Route]]:
        routes = self.routes(task, include_unapproved=only_route is not None)
        if only_route is not None:
            routes = [(i, r) for i, r in routes if i == only_route]
        if not routes:
            raise AppError(
                status=503,
                code="ai_not_configured",
                title="This AI feature is not available right now",
                detail=(
                    f"No usable route for {task.name}: a provider key is missing or no route "
                    "has passed evaluation."
                ),
            )
        return routes

    def _prepare(
        self, task: Task, variables: dict[str, str], history: Sequence[Message] = ()
    ) -> tuple[RenderedPrompt, dict[str, Any]]:
        prompt = self.prompts.get(task.prompt_id, task.prompt_version)
        untrusted = [v for k, v in variables.items() if not _trusted(prompt.spec.variables, k)]
        injection = any(looks_like_injection(v) for v in untrusted)
        cleaned: dict[str, str] = {}
        redactions = 0
        for name, value in variables.items():
            if _trusted(prompt.spec.variables, name):
                cleaned[name] = value
            else:
                cleaned[name], count = redact(value)
                redactions += count
        try:
            rendered = prompt.render(cleaned)
        except PromptVariableError as exc:
            raise AppError(
                status=422,
                code="ai_invalid_input",
                title="This text can't be sent",
                detail=str(exc),
            ) from exc
        if history and not task.history:
            raise ValueError(f"{task.name} does not take conversation history")
        turns, history_redactions = _history(history, task.history, task.max_history_chars)
        return rendered, {
            "redactions": redactions + history_redactions,
            "injection": injection,
            "history": turns,
            # What the model was sent, for output checks that compare the answer with its
            # input (models.Correction); never recorded.
            "inputs": cleaned,
        }

    async def _check_limits(self, ctx: CallContext) -> None:
        today = start_of_utc_day(self._now())
        settings = await self.current_settings() if self.current_settings else self.settings
        if settings.ai_global_daily_budget_usd <= 0 or await self.ledger.spent_since(
            today
        ) >= Decimal(str(settings.ai_global_daily_budget_usd)):
            raise AppError(
                status=503,
                code="ai_paused",
                title="AI features are paused for today",
                detail="The service's daily AI spending limit has been reached.",
            )
        if ctx.user_id is None:
            return
        wait = await self.limits.take_user_request(
            ctx.user_id, self.settings.ai_user_requests_per_minute
        )
        if wait is not None:
            raise AppError(
                status=429,
                code="ai_rate_limited",
                title="Too many AI requests",
                detail=f"Try again in {int(wait) + 1} seconds.",
                extra={"retry_after_seconds": int(wait) + 1},
            )
        spent = await self.ledger.spent_since(today, ctx.user_id)
        if spent >= Decimal(str(settings.ai_user_daily_budget_usd)):
            raise AppError(
                status=429,
                code="ai_daily_limit_reached",
                title="You've reached today's AI limit",
                detail="It resets at midnight UTC.",
            )

    def _request(
        self,
        task: Task,
        route: Route,
        prompt: RenderedPrompt,
        ctx: CallContext,
        history: tuple[Message, ...] = (),
    ) -> GenerateRequest:
        output = OUTPUT_MODELS[task.output] if task.output else None
        return GenerateRequest(
            model=route.model,
            system=prompt.system,
            messages=(*history, Message("user", prompt.user)),
            temperature=route.temperature,
            max_output_tokens=task.max_output_tokens,
            json_schema=output.model_json_schema() if output else None,
            schema_name=task.output or "output",
            safety_id=(
                pseudonym(ctx.user_id, route.provider.value, self._pseudonym_key)
                if ctx.user_id
                else None
            ),
            reasoning=route.reasoning,
            voice=task.voice,
        )

    # --- complete answers -----------------------------------------------------------------

    async def _run_routes(
        self,
        task: Task,
        prompt: RenderedPrompt,
        routes: list[tuple[int, Route]],
        ctx: CallContext,
        attempts: _Attempts,
    ) -> TaskResult:
        output_model = OUTPUT_MODELS[task.output] if task.output else None
        last_error: ProviderError | None = None
        for index, route in routes:
            if await self.limits.breaker_open(route.key):
                attempts.add(index, route, 1, CallStatus.CIRCUIT_OPEN)
                continue
            request = self._request(task, route, prompt, ctx, attempts.meta["history"])
            model_info = self.catalog.model(route.provider, route.model)
            repaired = False
            attempt = 0
            while attempt < route.attempts:
                attempt += 1
                started = time.perf_counter()
                try:
                    result = await self._call(route, request)
                except ProviderError as exc:
                    elapsed = _ms(started)
                    attempts.add(
                        index,
                        route,
                        attempt,
                        CallStatus(exc.kind.value),
                        latency_ms=elapsed,
                        error=exc.message,
                    )
                    last_error = exc
                    if exc.kind in _BREAKER:
                        await self._breaker_failure(route)
                    if exc.kind == ErrorKind.CONTENT_BLOCKED:
                        raise _blocked() from exc
                    if exc.kind in RETRYABLE and attempt < route.attempts:
                        await self._sleep(_backoff(attempt, exc.retry_after))
                        continue
                    break  # next route
                elapsed = _ms(started)
                cost = model_info.cost(result.usage, self._now().date())
                if task.voice and not result.audio:
                    attempts.add(
                        index,
                        route,
                        attempt,
                        CallStatus.INVALID_OUTPUT,
                        usage=result.usage,
                        cost=cost,
                        latency_ms=elapsed,
                        error="No audio in the answer",
                        provider_request_id=result.provider_request_id,
                    )
                    last_error = ProviderError(
                        ErrorKind.INVALID_OUTPUT, route.provider, "No audio in the answer"
                    )
                    continue
                if output_model is None:
                    attempts.add(
                        index,
                        route,
                        attempt,
                        CallStatus.OK,
                        usage=result.usage,
                        cost=cost,
                        latency_ms=elapsed,
                        provider_request_id=result.provider_request_id,
                    )
                    await self.limits.breaker_success(route.key)
                    return self._result(task, prompt, route, index, result, None, attempts)
                try:
                    parsed = output_model.model_validate_json(
                        _unfence(result.text), context={"inputs": attempts.meta["inputs"]}
                    )
                except ValidationError as exc:
                    attempts.add(
                        index,
                        route,
                        attempt,
                        CallStatus.INVALID_OUTPUT,
                        usage=result.usage,
                        cost=cost,
                        latency_ms=elapsed,
                        error=_summary(exc),
                        provider_request_id=result.provider_request_id,
                    )
                    last_error = ProviderError(
                        ErrorKind.INVALID_OUTPUT, route.provider, _summary(exc)
                    )
                    if repaired:
                        break  # one repair per route, then the next route
                    repaired = True
                    request = _repair(request, result.text, exc)
                    attempt -= 1  # a repair is not a retry of a failed call
                    continue
                attempts.add(
                    index,
                    route,
                    attempt,
                    CallStatus.OK,
                    usage=result.usage,
                    cost=cost,
                    latency_ms=elapsed,
                    provider_request_id=result.provider_request_id,
                )
                await self.limits.breaker_success(route.key)
                return self._result(task, prompt, route, index, result, parsed, attempts)
        raise _unavailable(task, last_error)

    async def _call(self, route: Route, request: GenerateRequest) -> GenerateResult:
        provider = self.providers[route.provider]
        try:
            # The SDK has the same timeout; this is the backstop if a call hangs anyway.
            async with asyncio.timeout(route.timeout_s + self._margin):
                return await provider.generate(request, route.timeout_s)
        except TimeoutError as exc:
            raise ProviderError(ErrorKind.TIMEOUT, route.provider, "No answer in time") from exc

    def _result(
        self,
        task: Task,
        prompt: RenderedPrompt,
        route: Route,
        index: int,
        result: GenerateResult,
        parsed: BaseModel | None,
        attempts: _Attempts,
    ) -> TaskResult:
        usage = sum(
            (
                Usage(c.input_tokens, c.output_tokens, c.reasoning_tokens, c.cached_input_tokens)
                for c in attempts.rows
            ),
            Usage(),
        )
        return TaskResult(
            task=task.name,
            text=result.text,
            output=parsed,
            provider=route.provider,
            model=route.model,
            prompt_id=prompt.id,
            prompt_version=prompt.version,
            usage=usage,
            estimated_cost_usd=sum((c.estimated_cost_usd for c in attempts.rows), Decimal(0)),
            latency_ms=sum(c.latency_ms for c in attempts.rows),
            route_index=index,
            attempts=len(attempts.rows),
            approved_route=route.approved_by is not None,
            audio=result.audio,
            audio_mime=result.audio_mime,
        )

    # --- streaming ------------------------------------------------------------------------

    async def _stream_routes(
        self,
        task: Task,
        prompt: RenderedPrompt,
        routes: list[tuple[int, Route]],
        ctx: CallContext,
        attempts: _Attempts,
    ) -> AsyncIterator[str | TaskResult]:
        last_error: ProviderError | None = None
        for index, route in routes:
            if await self.limits.breaker_open(route.key):
                attempts.add(index, route, 1, CallStatus.CIRCUIT_OPEN, streamed=True)
                continue
            request = self._request(task, route, prompt, ctx, attempts.meta["history"])
            model_info = self.catalog.model(route.provider, route.model)
            for attempt in range(1, route.attempts + 1):
                started = time.perf_counter()
                parts: list[str] = []
                try:
                    async with asyncio.timeout(route.timeout_s + self._margin):
                        async for event in self.providers[route.provider].stream(
                            request, route.timeout_s
                        ):
                            if isinstance(event, StreamDelta):
                                parts.append(event.text)
                                yield event.text
                            elif isinstance(event, StreamEnd):
                                cost = model_info.cost(event.usage, self._now().date())
                                attempts.add(
                                    index,
                                    route,
                                    attempt,
                                    CallStatus.OK,
                                    usage=event.usage,
                                    cost=cost,
                                    latency_ms=_ms(started),
                                    streamed=True,
                                    provider_request_id=event.provider_request_id,
                                )
                                await self.limits.breaker_success(route.key)
                                yield self._result(
                                    task,
                                    prompt,
                                    route,
                                    index,
                                    GenerateResult(
                                        "".join(parts), event.usage, event.finish_reason
                                    ),
                                    None,
                                    attempts,
                                )
                                return
                    raise ProviderError(
                        ErrorKind.INVALID_OUTPUT, route.provider, "The stream ended without usage"
                    )
                except (ProviderError, TimeoutError) as raw:
                    exc = (
                        raw
                        if isinstance(raw, ProviderError)
                        else ProviderError(ErrorKind.TIMEOUT, route.provider, "No answer in time")
                    )
                    attempts.add(
                        index,
                        route,
                        attempt,
                        CallStatus(exc.kind.value),
                        latency_ms=_ms(started),
                        error=exc.message,
                        streamed=True,
                    )
                    last_error = exc
                    if exc.kind in _BREAKER:
                        await self._breaker_failure(route)
                    if parts:
                        # Text already reached the learner: say so instead of silently
                        # continuing with a different model.
                        raise AppError(
                            status=502,
                            code="ai_stream_interrupted",
                            title="The answer was interrupted",
                            detail="Please ask again.",
                        ) from exc
                    if exc.kind == ErrorKind.CONTENT_BLOCKED:
                        raise _blocked() from exc
                    if exc.kind in RETRYABLE and attempt < route.attempts:
                        await self._sleep(_backoff(attempt, exc.retry_after))
                        continue
                    break
        raise _unavailable(task, last_error)

    # --- bookkeeping ----------------------------------------------------------------------

    async def _breaker_failure(self, route: Route) -> None:
        opened = await self.limits.breaker_failure(
            route.key, self.settings.ai_breaker_failures, self.settings.ai_breaker_open_seconds
        )
        if opened:
            log.warning("ai.breaker_opened", route=route.key)

    async def _record(self, attempts: _Attempts) -> None:
        try:
            await self.ledger.record(attempts.rows)
        except Exception:  # recording must not turn a delivered answer into an error
            log.exception("ai.ledger_write_failed", task=attempts.task.name)
        for row in attempts.rows:
            log.info(
                "ai.call",
                task=row.task,
                feature=row.feature,
                provider=row.provider.value,
                model=row.model,
                status=row.status.value,
                attempt=row.attempt,
                input_tokens=row.input_tokens,
                output_tokens=row.output_tokens,
                estimated_cost_usd=str(row.estimated_cost_usd),
                latency_ms=row.latency_ms,
                redactions=row.redactions,
                injection_suspected=row.injection_suspected,
            )


def _history(
    turns: Sequence[Message], limit: int, max_chars: int
) -> tuple[tuple[Message, ...], int]:
    """Earlier turns as the providers expect them: the newest ``limit`` turns that fit in
    ``max_chars``, consecutive turns of one role merged, starting with a user turn and ending
    with an assistant turn (the new message is the next user turn; an earlier message that
    never got an answer is dropped). Learner turns are redacted like any other learner text."""
    kept: list[Message] = []
    used = 0
    for turn in reversed(turns[-limit:] if limit else ()):
        if used + len(turn.text) > max_chars:
            break
        kept.append(turn)
        used += len(turn.text)
    kept.reverse()
    merged: list[Message] = []
    redactions = 0
    for turn in kept:
        text = turn.text
        if turn.role == "user":
            text, count = redact(text)
            redactions += count
        if merged and merged[-1].role == turn.role:
            merged[-1] = Message(turn.role, f"{merged[-1].text}\n\n{text}")
        else:
            merged.append(Message(turn.role, text))
    while merged and merged[0].role != "user":
        merged.pop(0)
    if merged and merged[-1].role == "user":
        merged.pop()
    return tuple(merged), redactions


def _trusted(declared: Mapping[str, Any], name: str) -> bool:
    variable = declared.get(name)
    return bool(variable and variable.trusted)


def _ms(started: float) -> int:
    return int((time.perf_counter() - started) * 1000)


def _backoff(attempt: int, retry_after: float | None) -> float:
    if retry_after is not None:
        return min(retry_after, _MAX_BACKOFF)
    return min(0.5 * 2.0 ** (attempt - 1) + random.uniform(0, 0.25), _MAX_BACKOFF)  # noqa: S311


def _unfence(text: str) -> str:
    match = _FENCE.match(text)
    return match.group(1) if match else text


def _summary(exc: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(p) for p in e['loc']) or 'answer'}: {e['msg']}" for e in exc.errors()[:5]
    )


def _repair(request: GenerateRequest, bad: str, exc: ValidationError) -> GenerateRequest:
    return replace(
        request,
        messages=(
            *request.messages,
            Message("assistant", bad[:4000]),
            Message(
                "user",
                f"That answer did not pass the checks ({_summary(exc)}). "
                "Reply again with only a JSON object that matches the schema and fixes this.",
            ),
        ),
    )


def _blocked() -> AppError:
    return AppError(
        status=422,
        code="ai_content_blocked",
        title="This request can't be answered",
        detail="The AI provider's safety filter declined it. Try rephrasing.",
    )


def _unavailable(task: Task, error: ProviderError | None) -> AppError:
    log.error("ai.all_routes_failed", task=task.name, last_error=str(error) if error else None)
    return AppError(
        status=503,
        code="ai_unavailable",
        title="The AI service is not responding",
        detail="Please try again in a moment.",
    )
