import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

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
