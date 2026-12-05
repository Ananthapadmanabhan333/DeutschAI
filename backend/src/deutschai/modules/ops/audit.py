"""The audit log of staff actions (PRD CMS-FR-14, docs/OPERATIONS.md).

Every staff request that changes data is recorded in the same transaction as the change: a
hook on the request's database session adds the event just before the first commit made after
the staff permission check. If the change is rolled back, so is its record; if it commits, the
record commits with it. Reads of a learner's personal data are recorded explicitly with
``record``. Staff requests are those under ``/v1/admin/``, which all require a permission.
"""

import json
import uuid
from typing import Any

from fastapi import Request
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Session

from deutschai.modules.ops.models import AuditEvent
from deutschai.platform.request_context import current_request_id

WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
STAFF_PREFIX = "/v1/admin/"
MAX_BODY_CHARS = 16_000
SECRET_WORDS = ("password", "token", "secret", "api_key", "otp")


def _redact(value: Any) -> Any:
    if isinstance(value, dict):
        return {
            k: "[redacted]" if any(w in k.lower() for w in SECRET_WORDS) else _redact(v)
            for k, v in value.items()
        }
    if isinstance(value, list):
        return [_redact(v) for v in value]
    return value


def _body(raw: bytes, content_type: str) -> dict[str, Any] | None:
    """The request body for the record: JSON as sent (secrets redacted, size capped), other
    types (uploads) only as their type and size."""
    if not raw:
        return None
    if "application/json" not in content_type:
        return {"content_type": content_type.split(";")[0], "bytes": len(raw)}
    try:
        data = json.loads(raw)
    except ValueError:
        return {"content_type": "application/json", "bytes": len(raw), "invalid": True}
    text = json.dumps(_redact(data), ensure_ascii=False)
    if len(text) > MAX_BODY_CHARS:
        return {"truncated": True, "bytes": len(raw), "start": text[:MAX_BODY_CHARS]}
    return {"json": _redact(data)}


def _target(params: dict[str, Any]) -> uuid.UUID | None:
    """The first path parameter that is an ID (the thing acted on)."""
    for value in params.values():
        try:
            return uuid.UUID(str(value))
        except ValueError:
            continue
    return None


async def audit_hook(session: AsyncSession, request: Request) -> None:
    """Registered on every request's session (``app.state.session_hooks``)."""
    if request.method not in WRITE_METHODS or not request.url.path.startswith(STAFF_PREFIX):
        return
    content_type = request.headers.get("content-type", "")
    body: dict[str, Any] | None
    if "application/json" in content_type:
        body = _body(await request.body(), content_type)
    else:  # uploads: never read here (the handler streams them); type and size only
        length = request.headers.get("content-length", "")
        body = (
            {"content_type": content_type.split(";")[0], "bytes": int(length)}
            if content_type and length.isdigit() and int(length) > 0
            else None
        )

    @event.listens_for(session.sync_session, "before_commit")
    def add_event(sync: Session) -> None:
        user = getattr(request.state, "staff_user", None)
        if user is None or getattr(request.state, "audited", False):
            return
        request.state.audited = True
        route = request.scope.get("route")
        template = getattr(route, "path", request.url.path)
        params = {k: str(v) for k, v in request.path_params.items()}
        reason = request.query_params.get("reason")
        if body and isinstance(body.get("json"), dict):
            reason = body["json"].get("reason") or reason
        sync.add(
            AuditEvent(
                actor_id=user.user_id,
                actor_roles=sorted(user.roles),
                action=f"{request.method} {template}",
                path=request.url.path,
                target_id=_target(params),
                params=params,
                reason=str(reason)[:500] if reason else None,
                body=body,
                request_id=current_request_id(),
            )
        )


async def record(
    session: AsyncSession,
    request: Request,
    action: str,
    target_id: uuid.UUID | None,
    *,
    reason: str | None = None,
    details: dict[str, Any] | None = None,
) -> None:
    """Records a staff action the hook doesn't see, such as viewing a learner's data. The
    caller commits."""
    user = request.state.staff_user
    session.add(
        AuditEvent(
            actor_id=user.user_id,
            actor_roles=sorted(user.roles),
            action=action,
            path=request.url.path,
            target_id=target_id,
            params={k: str(v) for k, v in request.path_params.items()},
            reason=reason,
            body={"json": details} if details else None,
            request_id=current_request_id(),
        )
    )
