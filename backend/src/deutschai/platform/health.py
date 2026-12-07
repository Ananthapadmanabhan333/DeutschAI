"""Liveness and readiness probes, plus an authenticated identity check."""

import asyncio
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from deutschai.platform.auth import CurrentPrincipal
from deutschai.platform.logging import get_logger
from deutschai.platform.redis import ping_redis

router = APIRouter(tags=["platform"])
log = get_logger("deutschai.health")
CHECK_TIMEOUT_SECONDS = 5.0


class LiveResponse(BaseModel):
    status: str


class ReadyResponse(BaseModel):
    status: str
    checks: dict[str, str]


class WhoAmIResponse(BaseModel):
    user_id: str
    role: str
    aal: str | None
    app_roles: list[str]


@router.get("/health/live", response_model=LiveResponse)
async def live() -> LiveResponse:
    """The process is up. Never touches dependencies."""
    return LiveResponse(status="ok")


@router.get(
    "/health/ready",
    response_model=ReadyResponse,
    responses={503: {"model": ReadyResponse}},
)
async def ready(request: Request) -> Any:
    """PostgreSQL and Redis are reachable. Load balancers route traffic only when this is 200."""

    async def check(name: str, probe: Any) -> tuple[str, str]:
        try:
            await asyncio.wait_for(probe, timeout=CHECK_TIMEOUT_SECONDS)
            return name, "ok"
        except Exception as exc:
            log.warning("health.check_failed", check=name, error_type=type(exc).__name__)
            return name, "unavailable"

    probes = [check("postgres", request.app.state.database.ping())]
    if request.app.state.redis is not None:
        probes.append(check("redis", ping_redis(request.app.state.redis)))
    results = await asyncio.gather(*probes)
    checks = dict(results)
    if request.app.state.redis is None:
        checks["redis"] = "disabled"
    healthy = all(value in ("ok", "disabled") for value in checks.values())
    body = ReadyResponse(status="ok" if healthy else "unavailable", checks=checks)
    return JSONResponse(body.model_dump(), status_code=200 if healthy else 503)


@router.get("/v1/auth/whoami", response_model=WhoAmIResponse)
async def whoami(principal: CurrentPrincipal) -> WhoAmIResponse:
    """Return the identity in a verified Supabase access token (end-to-end sign-in check)."""
    return WhoAmIResponse(
        user_id=str(principal.user_id),
        role=principal.role,
        aal=principal.aal,
        app_roles=list(principal.app_roles),
    )
