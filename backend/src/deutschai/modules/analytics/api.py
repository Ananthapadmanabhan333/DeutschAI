from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, status

from deutschai.modules.analytics.kpis import Kpis
from deutschai.modules.analytics.metrics import METRICS
from deutschai.modules.analytics.schemas import (
    AnalyticsConsentIn,
    AnalyticsConsentOut,
    BatchResult,
    Dashboard,
    EventBatch,
    MetricDefinition,
)
from deutschai.modules.analytics.service import AnalyticsService
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.modules.ops.public import record
from deutschai.platform.db import DbSession
from deutschai.platform.runtime import EffectiveSettings
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1", tags=["analytics"])
admin_router = APIRouter(prefix="/v1/admin/analytics", tags=["admin: analytics"])
Analyst = Annotated[AuthenticatedUser, Depends(require(Permission.ANALYTICS_READ))]


@router.get(
    "/me/analytics-consent",
    response_model=AnalyticsConsentOut,
    summary="Whether you allow product events (null: not asked yet)",
)
async def get_consent(user: CurrentUser, session: DbSession) -> AnalyticsConsentOut:
    return await AnalyticsService(session, user.user_id).consent()


@router.put(
    "/me/analytics-consent",
    response_model=AnalyticsConsentOut,
    summary="Allow or stop product events; stopping deletes the events already collected",
    dependencies=[Depends(rate_limit("analytics_consent", 30, 3600))],
)
async def put_consent(
    body: AnalyticsConsentIn, user: CurrentUser, session: DbSession
) -> AnalyticsConsentOut:
    return await AnalyticsService(session, user.user_id).set_consent(body.granted)


@router.post(
    "/analytics/events",
    response_model=BatchResult,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Product events from the apps (stored only with consent; no free text)",
    dependencies=[Depends(rate_limit("analytics_events", 120, 60))],
)
async def post_events(body: EventBatch, user: CurrentUser, session: DbSession) -> BatchResult:
    return await AnalyticsService(session, user.user_id).ingest(body)


@admin_router.get(
    "/metrics",
    response_model=list[MetricDefinition],
    summary="The metrics dictionary: every launch KPI's definition and targets",
)
async def metrics(_: Analyst) -> list[MetricDefinition]:
    return [
        MetricDefinition(
            key=m.key,
            name=m.name,
            group=m.group,
            unit=m.unit,
            definition=m.definition,
            source=m.source,
            success=m.success,
            stretch=m.stretch,
            better=m.better,
            from_product_data=m.from_product_data,
        )
        for m in METRICS
    ]


@admin_router.get(
    "/dashboard",
    response_model=Dashboard,
    summary="Launch KPIs, funnel, retention cohorts, feature use and product events",
)
async def dashboard(
    request: Request,
    _: Analyst,
    session: DbSession,
    settings: EffectiveSettings,
    days: Annotated[int, Query(ge=7, le=180)] = 30,
) -> Dashboard:
    result = await Kpis(session, settings, days).dashboard()
    await record(session, request, "analytics.view", None, details={"days": days})
    await session.commit()
    return result
