"""Settings that staff may change at runtime, without a release (PRD CMS-FR-10, US-CMS-11).

Only the keys in ``OVERRIDABLE`` can change; each is a field of ``Settings`` and is validated by
that field's own rules. The values live in the database (``ops.config_values``, loaded by the
ops module) and are read through ``RuntimeConfig.settings()``, which caches them for
``TTL_SECONDS``, so a change reaches every API process within that time.
"""

import time
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated, Any

from fastapi import Depends, Request
from pydantic import TypeAdapter, ValidationError

from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError
from deutschai.platform.logging import get_logger

log = get_logger("deutschai.runtime")
TTL_SECONDS = 30


@dataclass(frozen=True)
class Overridable:
    key: str
    label: str
    help: str
    group: str


OVERRIDABLE: dict[str, Overridable] = {
    o.key: o
    for o in (
        Overridable(
            "feature_tutor",
            "AI tutor",
            "Chat, role plays and the correction, grammar and translation tools.",
            "Features",
        ),
        Overridable(
            "feature_writing",
            "Writing feedback",
            "AI evaluation of written texts.",
            "Features",
        ),
        Overridable(
            "feature_speaking",
            "Speaking",
            "Recording, speech recognition and spoken-answer feedback.",
            "Features",
        ),
        Overridable(
            "ai_user_daily_budget_usd",
            "AI spend per learner per day (USD)",
            "Estimated provider cost; at the limit the learner is asked to come back tomorrow.",
            "Limits",
        ),
        Overridable(
            "ai_global_daily_budget_usd",
            "AI spend per day, all learners (USD)",
            "At the limit AI features pause for everyone until the next UTC day.",
            "Limits",
        ),
        Overridable(
            "speech_daily_seconds_per_user",
            "Speech recognised per learner per day (seconds)",
            "Audio a learner may have recognised each UTC day.",
            "Limits",
        ),
        Overridable(
            "streak_freezes_per_month",
            "Free streak freezes per month",
            "Missed days covered automatically each calendar month. Never sold.",
            "Motivation",
        ),
        Overridable(
            "billing_enforced",
            "Enforce plan limits",
            "Free-tier limits and paid allowances refuse use beyond them. Keep off until prices "
            "and paywall copy are approved; usage is counted either way.",
            "Billing",
        ),
        Overridable(
            "mobile_min_version",
            "Oldest supported mobile app version",
            "Older apps show an update screen. Raise it after a change old apps can't handle.",
            "Apps",
        ),
        Overridable(
            "beta_invite_required",
            "Invite code required",
            "Closed beta: new learners must enter an invite code. Turn off to open sign-up.",
            "Access",
        ),
    )
}


def validate(key: str, value: Any) -> Any:
    """The value checked and converted by the setting's own field rules."""
    if key not in OVERRIDABLE:
        raise AppError(
            status=400,
            code="config_key_unknown",
            title="This setting can't be changed at runtime",
        )
    field = Settings.model_fields[key]
    # The field's type with its constraints (ge, le, pattern), built at runtime.
    adapter: TypeAdapter[Any] = TypeAdapter(Annotated[field.annotation, field])  # type: ignore[arg-type]
    try:
        return adapter.validate_python(value)
    except ValidationError as exc:
        raise AppError(
            status=400,
            code="config_value_invalid",
            title=f"Invalid value for {OVERRIDABLE[key].label}",
            detail=str(exc.errors()[0]["msg"]),
        ) from exc


class RuntimeConfig:
    def __init__(
        self, base: Settings, loader: Callable[[], Awaitable[dict[str, Any]]] | None = None
    ) -> None:
        self.base = base
        self.loader = loader
        self._cached: Settings = base
        self._loaded_at = 0.0

    def invalidate(self) -> None:
        self._loaded_at = 0.0

    async def settings(self) -> Settings:
        """The deployment's settings with the console's overrides applied."""
        if self.loader is None or time.monotonic() - self._loaded_at < TTL_SECONDS:
            return self._cached
        try:
            stored = await self.loader()
        except Exception:
            log.exception("runtime_config.load_failed")
            return self._cached
        overrides = {}
        for key, value in stored.items():
            try:
                overrides[key] = validate(key, value)
            except AppError:
                log.warning("runtime_config.value_ignored", key=key)
        self._cached = self.base.model_copy(update=overrides)
        self._loaded_at = time.monotonic()
        return self._cached


async def current_settings(request: Request) -> Settings:
    """FastAPI dependency: the settings in effect now (deployment plus overrides)."""
    runtime: RuntimeConfig | None = getattr(request.app.state, "runtime", None)
    return await runtime.settings() if runtime else request.app.state.settings


EffectiveSettings = Annotated[Settings, Depends(current_settings)]


def feature(name: str) -> Callable[[Request], Awaitable[None]]:
    """Router dependency: refuses new work (POST requests, which call AI) while a feature is
    switched off in the console. Reading earlier conversations and feedback still works."""

    async def check(request: Request) -> None:
        if request.method != "POST":
            return
        settings = await current_settings(request)
        if not getattr(settings, f"feature_{name}"):
            label = OVERRIDABLE[f"feature_{name}"].label
            raise AppError(
                status=503,
                code="feature_paused",
                title=f"{label} is paused for now",
                detail=f"{label} is paused for now and will be back soon. Everything else "
                "works as usual.",
            )

    return check
