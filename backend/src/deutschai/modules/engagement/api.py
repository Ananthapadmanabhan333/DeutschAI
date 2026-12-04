import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select

from deutschai.modules.engagement.models import PushDevice
from deutschai.modules.engagement.repository import AchievementCatalog, EngagementRepository
from deutschai.modules.engagement.schemas import (
    AchievementCreate,
    AchievementOut,
    AchievementUpdate,
    EarnedAchievementOut,
    NotificationOut,
    ReadAllOut,
)
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination

router = APIRouter(prefix="/v1", tags=["engagement"])
admin_router = APIRouter(prefix="/v1/admin/achievements", tags=["admin: achievements"])
Manager = Annotated[AuthenticatedUser, Depends(require(Permission.ACHIEVEMENTS_MANAGE))]


@router.get("/notifications", response_model=Page[NotificationOut])
async def list_notifications(
    user: CurrentUser,
    session: DbSession,
    page: Pagination,
    unread: Annotated[bool, Query(description="Only unread notifications")] = False,
) -> Page[NotificationOut]:
    rows, cursor = await EngagementRepository(session, user.user_id).list_notifications(
        page, unread
    )
    return Page(items=[NotificationOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.post("/notifications/{notification_id}/read", response_model=NotificationOut)
async def mark_read(
    notification_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> NotificationOut:
    row = await EngagementRepository(session, user.user_id).mark_read(notification_id)
    if row is None:
        raise not_found("Notification")
    await session.commit()
    return NotificationOut.model_validate(row)


@router.post("/notifications/read-all", response_model=ReadAllOut)
async def mark_all_read(user: CurrentUser, session: DbSession) -> ReadAllOut:
    count = await EngagementRepository(session, user.user_id).mark_all_read()
    await session.commit()
    return ReadAllOut(marked_read=count)


@router.get("/achievements", response_model=Page[AchievementOut], summary="Achievement catalogue")
async def list_achievements(
    _: CurrentUser, session: DbSession, page: Pagination
) -> Page[AchievementOut]:
    rows, cursor = await AchievementCatalog(session).list(page, active_only=True)
    return Page(items=[AchievementOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/me/achievements", response_model=list[EarnedAchievementOut])
async def my_achievements(user: CurrentUser, session: DbSession) -> list[EarnedAchievementOut]:
    rows = await EngagementRepository(session, user.user_id).earned()
    return [
        EarnedAchievementOut(achievement=AchievementOut.model_validate(a), awarded_at=at)
        for a, at in rows
    ]


@admin_router.get("", response_model=Page[AchievementOut])
async def admin_list_achievements(
    _: Manager, session: DbSession, page: Pagination
) -> Page[AchievementOut]:
    rows, cursor = await AchievementCatalog(session).list(page, active_only=False)
    return Page(items=[AchievementOut.model_validate(r) for r in rows], next_cursor=cursor)


@admin_router.post("", response_model=AchievementOut, status_code=status.HTTP_201_CREATED)
async def create_achievement(
    payload: AchievementCreate, _: Manager, session: DbSession
) -> AchievementOut:
    row = await AchievementCatalog(session).create(payload.code, payload.title, payload.description)
    await session.commit()
    return AchievementOut.model_validate(row)


@admin_router.patch("/{achievement_id}", response_model=AchievementOut)
async def update_achievement(
    achievement_id: uuid.UUID, payload: AchievementUpdate, _: Manager, session: DbSession
) -> AchievementOut:
    catalog = AchievementCatalog(session)
    row = await catalog.get(achievement_id)
    if row is None:
        raise not_found("Achievement")
    row = await catalog.update(row, payload.model_dump(exclude_unset=True))
    await session.commit()
    return AchievementOut.model_validate(row)


# --- push devices and the app's minimum version (PRD PLT-FR-06, PLT-FR-10) --------------------


class PushDeviceIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=8, max_length=512)
    platform: Literal["android", "ios", "web"]
    app_version: str | None = Field(default=None, pattern=r"^\d+\.\d+\.\d+$")


class PushDeviceOut(BaseModel):
    platform: str
    registered: bool
    delivery: Literal["off", "log"]


@router.put(
    "/me/push-devices",
    response_model=PushDeviceOut,
    summary="Register this device for push notifications (after the learner opts in)",
)
async def register_push_device(
    body: PushDeviceIn, user: CurrentUser, session: DbSession, request: Request
) -> PushDeviceOut:
    row = await session.scalar(select(PushDevice).where(PushDevice.token == body.token))
    if row is None:
        row = PushDevice(token=body.token, user_id=user.user_id, platform=body.platform)
        session.add(row)
    row.user_id = user.user_id  # a device signed in to another account moves to it
    row.platform = body.platform
    row.app_version = body.app_version
    row.last_seen_at = datetime.now(UTC)
    await session.commit()
    return PushDeviceOut(
        platform=body.platform,
        registered=True,
        delivery=request.app.state.settings.push_provider,
    )


class TokenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    token: str = Field(min_length=8, max_length=512)


@router.post(
    "/me/push-devices/remove",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Stop push notifications on this device",
)
async def remove_push_device(body: TokenIn, user: CurrentUser, session: DbSession) -> None:
    await session.execute(
        delete(PushDevice).where(PushDevice.token == body.token, PushDevice.user_id == user.user_id)
    )
    await session.commit()


class AppConfigOut(BaseModel):
    min_supported_version: str
    push_delivery: Literal["off", "log"]


@router.get(
    "/app-config",
    response_model=AppConfigOut,
    summary="What the apps need before sign-in: the oldest supported version",
)
async def app_config(request: Request) -> AppConfigOut:
    settings = request.app.state.settings
    return AppConfigOut(
        min_supported_version=settings.mobile_min_version, push_delivery=settings.push_provider
    )
