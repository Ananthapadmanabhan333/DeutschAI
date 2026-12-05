"""Staff APIs for operations (docs/OPERATIONS.md): the audit log, runtime configuration and the
support console (one learner's account, activity and consents, and their data export)."""

import json
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

import httpx
from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, ConfigDict, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from deutschai.modules.billing.public import PlanSummary, plan_summary
from deutschai.modules.engagement.public import EngagementSummary, engagement_summary
from deutschai.modules.exams.public import exam_status
from deutschai.modules.identity import AuthenticatedUser, Permission, require
from deutschai.modules.identity.public import AdminUserOut, account_view
from deutschai.modules.learning.public import LearnerTotals, learner_totals
from deutschai.modules.ops.audit import record
from deutschai.modules.ops.export import export_user
from deutschai.modules.ops.models import AuditEvent, ConfigValue
from deutschai.modules.quality.public import report_counts
from deutschai.modules.speech.public import ConsentState, consent_state
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.logging import get_logger
from deutschai.platform.pagination import Page, Pagination, keyset_page
from deutschai.platform.runtime import OVERRIDABLE, EffectiveSettings, RuntimeConfig, validate
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1/admin", tags=["admin: operations"])
log = get_logger("deutschai.ops")
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]

# --- audit log --------------------------------------------------------------------------------


class AuditEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    occurred_at: datetime
    actor_id: uuid.UUID
    actor_roles: list[str]
    action: str
    path: str
    target_id: uuid.UUID | None
    params: dict[str, Any]
    reason: str | None
    body: dict[str, Any] | None
    request_id: str | None


@router.get("/audit", response_model=Page[AuditEventOut], summary="The audit log, newest first")
async def audit_log(
    _: Annotated[AuthenticatedUser, Depends(require(Permission.AUDIT_READ))],
    session: DbSession,
    page: Pagination,
    actor: uuid.UUID | None = None,
    target: uuid.UUID | None = None,
    action: Annotated[str | None, Query(max_length=100)] = None,
) -> Page[AuditEventOut]:
    stmt = select(AuditEvent)
    if actor is not None:
        stmt = stmt.where(AuditEvent.actor_id == actor)
    if target is not None:
        stmt = stmt.where(AuditEvent.target_id == target)
    if action:
        stmt = stmt.where(AuditEvent.action.icontains(action, autoescape=True))
    rows, cursor = await keyset_page(session, stmt, [AuditEvent.occurred_at, AuditEvent.id], page)
    return Page(items=[AuditEventOut.model_validate(r) for r in rows], next_cursor=cursor)


# --- runtime configuration ---------------------------------------------------------------------

ConfigManager = Annotated[AuthenticatedUser, Depends(require(Permission.CONFIG_MANAGE))]


class ConfigItemOut(BaseModel):
    key: str
    label: str
    help: str
    group: str
    type: str  # bool, int, float or str
    default: Any  # the deployment's value
    value: Any  # the console's value, or null when the default applies
    effective: Any
    updated_by: uuid.UUID | None
    updated_at: datetime | None


def _type_name(key: str) -> str:
    annotation = Settings.model_fields[key].annotation
    return getattr(annotation, "__name__", "str")


@router.get("/config", response_model=list[ConfigItemOut], summary="Settings changeable at runtime")
async def list_config(
    _: ConfigManager, request: Request, session: DbSession, current: EffectiveSettings
) -> list[ConfigItemOut]:
    base: Settings = request.app.state.settings
    stored = {c.key: c for c in (await session.scalars(select(ConfigValue))).all()}
    return [
        ConfigItemOut(
            key=key,
            label=o.label,
            help=o.help,
            group=o.group,
            type=_type_name(key),
            default=getattr(base, key),
            value=stored[key].value if key in stored else None,
            effective=getattr(current, key),
            updated_by=stored[key].updated_by if key in stored else None,
            updated_at=stored[key].updated_at if key in stored else None,
        )
        for key, o in OVERRIDABLE.items()
    ]


class ConfigIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    value: Any
    reason: Reason


def _runtime(request: Request) -> RuntimeConfig | None:
    return getattr(request.app.state, "runtime", None)


@router.put("/config/{key}", response_model=list[ConfigItemOut])
async def set_config(
    key: str,
    body: ConfigIn,
    actor: ConfigManager,
    request: Request,
    session: DbSession,
) -> list[ConfigItemOut]:
    """Change a setting for every API process (within 30 seconds). Recorded with its reason."""
    value = validate(key, body.value)
    stmt = insert(ConfigValue).values(key=key, value=value, updated_by=actor.user_id)
    await session.execute(
        stmt.on_conflict_do_update(
            index_elements=[ConfigValue.key],
            set_={"value": value, "updated_by": actor.user_id, "updated_at": datetime.now(UTC)},
        )
    )
    await session.commit()
    log.info("config.changed", key=key)
    if runtime := _runtime(request):
        runtime.invalidate()
    return await list_config(actor, request, session, await _effective(request))


@router.delete("/config/{key}", response_model=list[ConfigItemOut])
async def reset_config(
    key: str,
    reason: Annotated[str, Query(min_length=3, max_length=500)],
    actor: ConfigManager,
    request: Request,
    session: DbSession,
) -> list[ConfigItemOut]:
    """Go back to the deployment's default for a setting."""
    validate(key, getattr(request.app.state.settings, key))  # unknown keys are refused
    await session.execute(delete(ConfigValue).where(ConfigValue.key == key))
    await session.commit()
    if runtime := _runtime(request):
        runtime.invalidate()
    return await list_config(actor, request, session, await _effective(request))


async def _effective(request: Request) -> Settings:
    runtime = _runtime(request)
    return await runtime.settings() if runtime else request.app.state.settings


# --- support console --------------------------------------------------------------------------


class SupportExamOut(BaseModel):
    exam: str
    phase: str | None  # preparing, sprint, final_days, after_exam
    days_left: int | None
    modules: dict[str, str]  # module title -> readiness status


class SupportOverview(BaseModel):
    account: AdminUserOut
    email: str | None  # only when the Supabase service key is configured
    email_lookup: bool
    learning: LearnerTotals
    engagement: EngagementSummary
    plan: PlanSummary
    exam: SupportExamOut | None
    speech_consent: ConsentState | None
    reports: dict[str, int]


async def _email(request: Request, user_id: uuid.UUID) -> str | None:
    settings: Settings = request.app.state.settings
    key = settings.supabase_service_role_key
    base = settings.supabase_internal_url or settings.supabase_url
    if key is None or base is None:
        return None
    try:
        response = await request.app.state.http.get(
            f"{str(base).rstrip('/')}/auth/v1/admin/users/{user_id}",
            headers={
                "apikey": key.get_secret_value(),
                "Authorization": f"Bearer {key.get_secret_value()}",
            },
        )
    except httpx.HTTPError:
        log.warning("support.email_lookup_failed")
        return None
    if response.status_code != 200:
        return None
    email = response.json().get("email")
    return str(email) if email else None


@router.get(
    "/support/users/{user_id}",
    response_model=SupportOverview,
    summary="One learner for support: account, activity, consents and reports (recorded)",
)
async def support_overview(
    user_id: uuid.UUID,
    request: Request,
    _: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_READ))],
    session: DbSession,
    current: EffectiveSettings,
) -> SupportOverview:
    account = await account_view(session, user_id)
    if account is None:
        raise not_found("User")
    now = datetime.now(UTC)
    status = await exam_status(session, current, user_id, now)
    overview = SupportOverview(
        account=account,
        email=await _email(request, user_id),
        email_lookup=request.app.state.settings.supabase_service_role_key is not None,
        learning=await learner_totals(session, user_id, now),
        engagement=await engagement_summary(session, current, user_id),
        plan=await plan_summary(session, user_id, current),
        exam=SupportExamOut(
            exam=status.short_name,
            phase=status.phase,
            days_left=status.days_left,
            modules={m.title: m.status for m in status.modules},
        )
        if status
        else None,
        speech_consent=await consent_state(session, user_id),
        reports=await report_counts(session, user_id),
    )
    # Looking at a learner's data is recorded too (PRD CMS-FR-11).
    await record(session, request, "support.view", user_id)
    await session.commit()
    return overview


class ExportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    reason: Reason


@router.post(
    "/support/users/{user_id}/export",
    summary="Everything stored about a learner, as JSON (recorded with the reason)",
    dependencies=[Depends(rate_limit("data_export", 20, 3600))],
)
async def support_export(
    user_id: uuid.UUID,
    body: ExportIn,
    _: Annotated[AuthenticatedUser, Depends(require(Permission.USERS_EXPORT))],
    session: DbSession,
) -> Response:
    if await account_view(session, user_id) is None:
        raise not_found("User")
    data = await export_user(session, user_id)
    await session.commit()  # the audit hook records the export with its reason
    return Response(
        content=json.dumps(data, ensure_ascii=False, indent=1, default=str),
        media_type="application/json",
        headers={
            "Content-Disposition": f'attachment; filename="deutschai-{user_id}.json"',
            "Cache-Control": "no-store",
        },
    )
