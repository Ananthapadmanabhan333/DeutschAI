"""RFC 9457 ``application/problem+json`` error responses with stable error codes."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError
from starlette.exceptions import HTTPException as StarletteHTTPException

from deutschai.platform.logging import get_logger
from deutschai.platform.request_context import current_request_id

PROBLEM_JSON = "application/problem+json"
log = get_logger("deutschai.errors")


class AppError(Exception):
    """Raise for expected, user-facing failures. ``code`` is stable and documented."""

    def __init__(
        self,
        *,
        status: int,
        code: str,
        title: str,
        detail: str | None = None,
        extra: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(title)
        self.status = status
        self.code = code
        self.title = title
        self.detail = detail
        self.extra = extra or {}


def must_exist[T](value: T | None, what: str) -> T:
    """For values that must exist because this request just created or verified them."""
    if value is None:
        raise RuntimeError(f"{what} unexpectedly missing")
    return value


def not_found(resource: str) -> AppError:
    """404 for missing resources. Also used for other users' data, so existence never leaks."""
    return AppError(status=404, code="not_found", title=f"{resource} not found")


def forbidden(detail: str | None = None) -> AppError:
    return AppError(
        status=403, code="forbidden", title="You are not allowed to do this", detail=detail
    )


def conflict(code: str, title: str, detail: str | None = None) -> AppError:
    return AppError(status=409, code=code, title=title, detail=detail)


# PostgreSQL SQLSTATE codes for integrity errors.
_UNIQUE_VIOLATION = "23505"
_FOREIGN_KEY_VIOLATION = "23503"
_CHECK_VIOLATIONS = {"23514", "23502"}  # check, not-null


def problem(
    *,
    status: int,
    code: str,
    title: str,
    detail: str | None = None,
    extra: dict[str, Any] | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    body: dict[str, Any] = {
        "type": f"https://errors.deutschai.app/{code}",
        "title": title,
        "status": status,
        "code": code,
        "correlation_id": current_request_id(),
    }
    if detail:
        body["detail"] = detail
    body.update(extra or {})
    return JSONResponse(body, status_code=status, media_type=PROBLEM_JSON, headers=headers)


_HTTP_CODES = {
    401: ("unauthenticated", "Authentication required"),
    403: ("forbidden", "You are not allowed to do this"),
    404: ("not_found", "Not found"),
    405: ("method_not_allowed", "Method not allowed"),
    429: ("rate_limited", "Too many requests"),
}


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        retry = exc.extra.get("retry_after")
        return problem(
            status=exc.status,
            code=exc.code,
            title=exc.title,
            detail=exc.detail,
            extra=exc.extra,
            headers={"Retry-After": str(retry)} if retry is not None else None,
        )

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors = [
            {"loc": list(err.get("loc", [])), "msg": err.get("msg"), "type": err.get("type")}
            for err in exc.errors()
        ]
        return problem(
            status=400,
            code="validation_failed",
            title="The request is not valid",
            extra={"errors": errors},
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code, title = _HTTP_CODES.get(exc.status_code, ("http_error", "Request failed"))
        detail = exc.detail if isinstance(exc.detail, str) and exc.detail != title else None
        return problem(
            status=exc.status_code,
            code=code,
            title=title,
            detail=detail,
            headers=getattr(exc, "headers", None),
        )

    @app.exception_handler(IntegrityError)
    async def _integrity(_: Request, exc: IntegrityError) -> JSONResponse:
        # Request validation catches almost everything first; this is the database backstop.
        cause = getattr(exc.orig, "__cause__", None)
        sqlstate = getattr(exc.orig, "sqlstate", None) or getattr(cause, "sqlstate", None)
        constraint = getattr(cause, "constraint_name", None)
        log.info("db.integrity_error", sqlstate=sqlstate, constraint=constraint)
        if sqlstate == _UNIQUE_VIOLATION:
            return problem(status=409, code="conflict", title="This already exists")
        if sqlstate == _FOREIGN_KEY_VIOLATION:
            return problem(
                status=409,
                code="reference_conflict",
                title="This refers to something that does not exist or is still in use",
            )
        if sqlstate in _CHECK_VIOLATIONS:
            return problem(
                status=400, code="constraint_violation", title="The data breaks a database rule"
            )
        log.exception("db.unexpected_integrity_error")
        return problem(status=500, code="internal_error", title="Something went wrong")

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        log.exception("request.unhandled_exception", error_type=type(exc).__name__)
        return problem(
            status=500,
            code="internal_error",
            title="Something went wrong on our side. Please try again.",
        )
