"""FastAPI application factory.

Run locally with:  uv run uvicorn --factory deutschai.main:create_app --reload
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from deutschai import __version__
from deutschai.modules.ai import build_gateway, build_speech_recognizer
from deutschai.modules.ops.audit import audit_hook
from deutschai.modules.ops.config import config_loader
from deutschai.modules.registry import ROUTERS
from deutschai.platform.auth import JwtVerifier
from deutschai.platform.config import Settings, get_settings
from deutschai.platform.db import Database
from deutschai.platform.error_tracking import init_error_tracking
from deutschai.platform.errors import register_error_handlers
from deutschai.platform.health import router as health_router
from deutschai.platform.logging import configure_logging, get_logger
from deutschai.platform.redis import create_redis
from deutschai.platform.request_context import RequestContextMiddleware
from deutschai.platform.runtime import RuntimeConfig
from deutschai.platform.security import SecurityHeadersMiddleware
from deutschai.platform.storage import build_object_store


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    configure_logging(
        service=settings.service_name,
        environment=settings.environment.value,
        level=settings.log_level,
        fmt=settings.log_format,
    )
    log = get_logger("deutschai.app")
    init_error_tracking(settings, "api")

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        app.state.database = Database(settings)
        app.state.redis = create_redis(settings)
        app.state.http = httpx.AsyncClient(timeout=10)
        app.state.jwt_verifier = JwtVerifier(settings, app.state.http)
        app.state.runtime = RuntimeConfig(settings, config_loader(app.state.database.sessionmaker))
        app.state.ai = build_gateway(settings, app.state.database.sessionmaker, app.state.redis)
        app.state.ai.current_settings = app.state.runtime.settings
        app.state.speech_recognizer = build_speech_recognizer(settings)
        app.state.speech_store = build_object_store(settings, settings.speech_bucket)
        app.state.content_store = build_object_store(settings, settings.content_audio_bucket)
        log.info("app.started", version=__version__)
        try:
            yield
        finally:
            await app.state.ai.aclose()
            await app.state.speech_recognizer.aclose()
            await app.state.http.aclose()
            if app.state.redis is not None:
                await app.state.redis.aclose()
            await app.state.database.dispose()
            log.info("app.stopped")

    app = FastAPI(
        title="DeutschAI API",
        version=__version__,
        lifespan=lifespan,
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        # The apps use the committed schema; production doesn't publish it (docs/SECURITY.md).
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    app.state.settings = settings
    app.state.session_hooks = (audit_hook,)
    register_error_handlers(app)
    if settings.cors_allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_allowed_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Request-ID"],
            expose_headers=["X-Request-ID"],
        )
    app.add_middleware(SecurityHeadersMiddleware, settings=settings)
    app.add_middleware(RequestContextMiddleware)  # outermost: wraps CORS and error handling
    app.include_router(health_router)
    for router in ROUTERS:
        app.include_router(router)
    return app
