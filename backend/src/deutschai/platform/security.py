"""HTTP hardening for the API (docs/SECURITY.md, OWASP ASVS V14): security headers on every
response, a cap on request size, and rate limits for routes that need more than the AI
limits (webhooks, event intake, reports, checkout and refund requests).
"""

import hashlib
import time
from collections.abc import Awaitable, Callable
from typing import Literal

from fastapi import Request
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError, problem
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.security")

# JSON never needs to load anything; the invoice page needs only its own inline styles.
CSP_API = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
CSP_HTML = (
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'none'; "
    "base-uri 'none'; form-action 'none'"
)


class SecurityHeadersMiddleware:
    """Adds security headers to every response that doesn't set its own, and refuses request
    bodies over ``max_request_bytes`` (413) before they are read."""

    def __init__(self, app: ASGIApp, settings: Settings) -> None:
        self.app = app
        self.max_bytes = settings.max_request_bytes
        self.hsts = settings.environment.value in ("staging", "production")

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope.get("headers") or [])
        length = headers.get(b"content-length")
        if length is not None and length.isdigit() and int(length) > self.max_bytes:
            response = problem(
                status=413,
                code="request_too_large",
                title="The request is too large",
                detail=f"Send at most {self.max_bytes // 1_000_000} MB.",
            )
            await response(scope, receive, send)
            return
        path: str = scope.get("path", "")
        personal = b"authorization" in headers
        docs = path.startswith(("/docs", "/openapi.json"))

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                raw = list(message.get("headers", []))
                present = {k.lower() for k, _ in raw}
                content_type = next((v for k, v in raw if k.lower() == b"content-type"), b"")

                def add(name: bytes, value: str) -> None:
                    if name not in present:
                        raw.append((name, value.encode()))

                add(b"x-content-type-options", "nosniff")
                add(b"referrer-policy", "no-referrer")
                add(b"x-frame-options", "DENY")
                add(b"permissions-policy", "camera=(), microphone=(), geolocation=()")
                if not docs:
                    html = content_type.startswith(b"text/html")
                    add(b"content-security-policy", CSP_HTML if html else CSP_API)
                if personal:
                    add(b"cache-control", "no-store")
                if self.hsts:
                    add(b"strict-transport-security", "max-age=63072000; includeSubDomains")
                message["headers"] = raw
            await send(message)

        await self.app(scope, receive, send_with_headers)


def _without_port(value: str) -> str:
    """``1.2.3.4:5678`` → ``1.2.3.4``; ``[2001:db8::1]:5678`` or CloudFront's
    ``2001:db8::1:5678`` → ``2001:db8::1``; an address without a port is kept."""
    if value.startswith("["):
        return value[1:].split("]", 1)[0]
    if ":" in value:
        return value.rsplit(":", 1)[0]
    return value


def client_ip(request: Request) -> str:
    """The caller's address: from the edge's header when ``client_ip_header`` is set (CloudFront
    sends address and port), otherwise as uvicorn reports it (run behind the load balancer with
    ``--proxy-headers`` and its address in ``--forwarded-allow-ips``)."""
    settings = getattr(request.app.state, "settings", None)
    header = getattr(settings, "client_ip_header", None)
    if header:
        value = request.headers.get(header, "").strip()
        if value:
            return _without_port(value)
    return request.client.host if request.client else "unknown"


def rate_limit(
    name: str, limit: int, window_seconds: int, by: Literal["user", "ip"] = "user"
) -> Callable[[Request], Awaitable[None]]:
    """Route dependency: at most ``limit`` requests per window, per signed-in user (or per IP
    address for routes without sign-in). Over the limit: 429 ``rate_limited`` with
    Retry-After. If Redis is unreachable the request is allowed and the failure logged: a
    limiter outage must not take the API down."""

    async def check(request: Request) -> None:
        key_part = client_ip(request)
        if by == "user":
            auth = request.headers.get("authorization", "")
            # The session's token identifies the caller; only a hash of it goes to Redis. (A
            # claim read before verification could be forged to use up someone else's limit.)
            key_part = hashlib.sha256(auth.encode()).hexdigest()[:32] if auth else key_part
        window = int(time.time()) // window_seconds
        key = f"rl:{name}:{key_part}:{window}"
        redis = getattr(request.app.state, "redis", None)
        if redis is None:
            return
        try:
            async with redis.pipeline(transaction=True) as pipe:
                pipe.incr(key)
                pipe.expire(key, window_seconds * 2)
                count, _ = await pipe.execute()
        except Exception as exc:
            log.warning("rate_limit.unavailable", name=name, error=type(exc).__name__)
            return
        if int(count) > limit:
            retry = window_seconds - int(time.time()) % window_seconds
            raise AppError(
                status=429,
                code="rate_limited",
                title="Too many requests",
                detail=f"Please wait {retry} seconds and try again.",
                extra={"retry_after": retry},
            )

    check.__qualname__ = f"rate_limit.{name}"
    return check
