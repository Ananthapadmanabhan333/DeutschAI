"""Supabase Auth's admin API: the sign-in user behind an account (docs/SECURITY.md).

Needs ``DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY``. Without it (local runs and tests) the calls
report that they could not act, and callers decide what that means.
"""

import uuid

import httpx

from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.auth_admin")


def _endpoint(settings: Settings, user_id: uuid.UUID) -> tuple[str, dict[str, str]] | None:
    key = settings.supabase_service_role_key
    base = settings.supabase_internal_url or settings.supabase_url
    if key is None or base is None:
        return None
    secret = key.get_secret_value()
    return (
        f"{str(base).rstrip('/')}/auth/v1/admin/users/{user_id}",
        {"apikey": secret, "Authorization": f"Bearer {secret}"},
    )


def can_manage_auth_users(settings: Settings) -> bool:
    return _endpoint(settings, uuid.UUID(int=0)) is not None


async def auth_user_email(
    http: httpx.AsyncClient, settings: Settings, user_id: uuid.UUID
) -> str | None:
    """The sign-in email, or None when it can't be looked up."""
    endpoint = _endpoint(settings, user_id)
    if endpoint is None:
        return None
    url, headers = endpoint
    try:
        response = await http.get(url, headers=headers)
    except httpx.HTTPError:
        log.warning("auth_admin.lookup_failed")
        return None
    if response.status_code != 200:
        return None
    email = response.json().get("email")
    return str(email) if email else None


async def delete_auth_user(http: httpx.AsyncClient, settings: Settings, user_id: uuid.UUID) -> bool:
    """Deletes the sign-in user, which also ends their sessions. Returns False when there is no
    service key to do it with; a user who is already gone counts as deleted. Raises
    ``auth_unavailable`` (503) when Supabase can't be reached or refuses."""
    endpoint = _endpoint(settings, user_id)
    if endpoint is None:
        return False
    url, headers = endpoint
    try:
        response = await http.delete(url, headers=headers)
    except httpx.HTTPError as exc:
        log.warning("auth_admin.delete_failed", error=type(exc).__name__)
        raise _unavailable() from exc
    if response.status_code in (200, 204, 404):
        return True
    log.warning("auth_admin.delete_refused", status=response.status_code)
    raise _unavailable()


def _unavailable() -> AppError:
    return AppError(
        status=503,
        code="auth_unavailable",
        title="We couldn't delete your account just now",
        detail="Nothing was deleted. Please try again in a few minutes.",
    )
