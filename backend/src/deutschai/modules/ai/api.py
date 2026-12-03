"""Admin endpoints for the AI gateway: usage and cost, routes, and provider checks.

Learner-facing AI endpoints belong to the feature modules (tutor, writing, ...), which call the
gateway. No endpoint here ever returns a provider key, only whether one is configured.
"""

from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from deutschai.modules.ai import AI
from deutschai.modules.ai.gateway import CallContext
from deutschai.modules.ai.ledger import usage_report
from deutschai.modules.identity import AuthenticatedUser, Permission, require
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError
from deutschai.platform.request_context import current_request_id

admin_router = APIRouter(prefix="/v1/admin/ai", tags=["admin: ai"])
UsageReader = Annotated[AuthenticatedUser, Depends(require(Permission.AI_READ_USAGE))]
Manager = Annotated[AuthenticatedUser, Depends(require(Permission.AI_MANAGE))]


class UsageRowOut(BaseModel):
    key: str
    calls: int
    succeeded: int
    failed: int
    input_tokens: int
    output_tokens: int
    estimated_cost_usd: Decimal
    avg_latency_ms: int


class UsageOut(BaseModel):
    days: int
    group_by: str
    rows: list[UsageRowOut]
    total_estimated_cost_usd: Decimal
    note: str = (
        "Costs are estimates from the price table in the AI configuration, not provider invoices."
    )


@admin_router.get("/usage", response_model=UsageOut, summary="AI calls, tokens and estimated cost")
async def get_usage(
    _: UsageReader,
    session: DbSession,
    days: Annotated[int, Query(ge=1, le=400)] = 30,
    group_by: Literal["task", "model", "day", "feature", "status"] = "task",
) -> UsageOut:
    rows = await usage_report(session, days, group_by)
    return UsageOut(
        days=days,
        group_by=group_by,
        rows=[UsageRowOut(**row.__dict__) for row in rows],
        total_estimated_cost_usd=sum((r.estimated_cost_usd for r in rows), Decimal(0)),
    )


class PriceOut(BaseModel):
    valid_from: date
    input_per_million_usd: Decimal
    output_per_million_usd: Decimal
    cached_input_per_million_usd: Decimal


class RouteOut(BaseModel):
    index: int
    provider: str
    model: str
    timeout_s: float
    attempts: int
    approved_by: str | None
    key_configured: bool
    usable: bool
    circuit_open: bool
    price_today: PriceOut


class TaskOut(BaseModel):
    name: str
    description: str
    prompt: str
    prompt_hash: str
    output: str | None
    stream: bool
    routes: list[RouteOut]


@admin_router.get("/tasks", response_model=list[TaskOut], summary="Tasks, prompts and routes")
async def list_tasks(_: Manager, ai: AI) -> list[TaskOut]:
    today = date.today()
    out = []
    for task in ai.catalog.tasks.values():
        usable = {i for i, _ in ai.routes(task)}
        routes = []
        for index, route in enumerate(task.routes):
            price = ai.catalog.model(route.provider, route.model).price_on(today)
            routes.append(
                RouteOut(
                    index=index,
                    provider=route.provider.value,
                    model=route.model,
                    timeout_s=route.timeout_s,
                    attempts=route.attempts,
                    approved_by=route.approved_by,
                    key_configured=route.provider in ai.providers,
                    usable=index in usable,
                    circuit_open=await ai.limits.breaker_open(route.key),
                    price_today=PriceOut(
                        valid_from=price.valid_from,
                        input_per_million_usd=price.input,
                        output_per_million_usd=price.output,
                        cached_input_per_million_usd=price.cached_input,
                    ),
                )
            )
        prompt = ai.prompts.get(task.prompt_id, task.prompt_version)
        out.append(
            TaskOut(
                name=task.name,
                description=task.description,
                prompt=task.prompt,
                prompt_hash=prompt.hash,
                output=task.output,
                stream=task.stream,
                routes=routes,
            )
        )
    return out


class CheckOut(BaseModel):
    provider: str
    model: str
    ok: bool
    code: str | None
    article: str | None
    english: str | None
    latency_ms: int | None
    estimated_cost_usd: Decimal | None


@admin_router.post(
    "/check",
    response_model=list[CheckOut],
    summary="Call every configured route once with a small test (costs a fraction of a cent)",
)
async def check_providers(user: Manager, ai: AI) -> list[CheckOut]:
    task = ai.catalog.task("system.connectivity_check")
    ctx = CallContext(feature="admin.check", user_id=user.user_id, request_id=current_request_id())
    results = []
    for index, route in ai.routes(task, include_unapproved=True):
        try:
            result = await ai.run(task.name, {"noun": "Haus"}, ctx, only_route=index)
        except AppError as exc:
            results.append(
                CheckOut(
                    provider=route.provider.value,
                    model=route.model,
                    ok=False,
                    code=exc.code,
                    article=None,
                    english=None,
                    latency_ms=None,
                    estimated_cost_usd=None,
                )
            )
            continue
        output = result.output
        results.append(
            CheckOut(
                provider=route.provider.value,
                model=route.model,
                ok=True,
                code=None,
                article=getattr(output, "article", None),
                english=getattr(output, "english", None),
                latency_ms=result.latency_ms,
                estimated_cost_usd=result.estimated_cost_usd,
            )
        )
    return results
