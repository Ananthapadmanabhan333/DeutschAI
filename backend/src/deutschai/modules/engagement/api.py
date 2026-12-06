import uuid
from datetime import UTC, date, datetime, time
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from deutschai.modules.engagement.gamification import (
    Gamification,
    LeaderboardOut,
    QuestsOut,
    XpOut,
)
from deutschai.modules.engagement.models import PushDevice, ReminderFrequency, ReminderSettings
from deutschai.modules.engagement.motivation import MotivationOut, MotivationService, Snapshot
from deutschai.modules.engagement.push import reminder_settings
from deutschai.modules.engagement.repository import AchievementCatalog, EngagementRepository
from deutschai.modules.engagement.schemas import (
    AchievementCreate,
    AchievementOut,
    AchievementUpdate,
    EarnedAchievementOut,
    NotificationOut,
    ReadAllOut,
)
from deutschai.modules.engagement.weekly import WeeklySummaryOut, weekly_summary
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.runtime import EffectiveSettings
from deutschai.platform.security import rate_limit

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
    dependencies=[Depends(rate_limit("push_devices", 20, 3600))],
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
    staff_mfa_required: bool  # the admin app asks for a second factor when true
    # Feature switches from the console (docs/OPERATIONS.md): apps say up front when one is off.
    features: dict[str, bool]


@router.get(
    "/app-config",
    response_model=AppConfigOut,
    summary="What the apps need before sign-in: the oldest supported version",
)
async def app_config(settings: EffectiveSettings) -> AppConfigOut:
    return AppConfigOut(
        min_supported_version=settings.mobile_min_version,
        push_delivery=settings.push_provider,
        staff_mfa_required=settings.staff_mfa_required,
        features={
            "tutor": settings.feature_tutor,
            "writing": settings.feature_writing,
            "speaking": settings.feature_speaking,
        },
    )


# --- daily goal, streak, XP and milestones (PRD M12, docs/MOTIVATION.md) ----------------------


@router.get(
    "/me/motivation",
    response_model=MotivationOut,
    summary="Today's practice minutes and goal, the streak, the week, XP and new milestones",
)
async def my_motivation(
    settings: EffectiveSettings, user: CurrentUser, session: DbSession
) -> MotivationOut:
    return await MotivationService(session, settings, user.user_id).summary()


# --- XP, levels, quests and the opt-in leaderboard (animation stage 10) ------------------------
# Every figure is worked out here from checked activity; none of these routes accepts XP.


async def _synced(
    session: DbSession, settings: EffectiveSettings, user_id: uuid.UUID
) -> tuple[Snapshot, Gamification, dict[date, dict[str, int]]]:
    snap = await MotivationService(session, settings, user_id).snapshot()
    game = Gamification(session, user_id)
    ledger = await game.sync(snap)
    return snap, game, ledger


@router.get(
    "/me/xp",
    response_model=XpOut,
    summary="Total XP, level, the last 30 days of XP by source, and rewards",
)
async def my_xp(settings: EffectiveSettings, user: CurrentUser, session: DbSession) -> XpOut:
    snap, _, ledger = await _synced(session, settings, user.user_id)
    await session.commit()
    return Gamification.xp_view(snap, ledger)


@router.get(
    "/me/quests",
    response_model=QuestsOut,
    summary="Today's and this week's quests with progress; bonuses are granted once each",
)
async def my_quests(
    settings: EffectiveSettings, user: CurrentUser, session: DbSession
) -> QuestsOut:
    snap, game, _ = await _synced(session, settings, user.user_id)
    result = await game.quests_view(snap)
    await session.commit()
    return result


@router.get(
    "/me/leaderboard",
    response_model=LeaderboardOut,
    summary="This week's league, if you joined it (off until you do)",
)
async def my_leaderboard(
    settings: EffectiveSettings, user: CurrentUser, session: DbSession
) -> LeaderboardOut:
    snap, game, _ = await _synced(session, settings, user.user_id)
    result = await game.board(snap.today)
    await session.commit()
    return result


@router.put(
    "/me/leaderboard",
    response_model=LeaderboardOut,
    summary="Join the weekly leaderboard under a generated pseudonym",
    dependencies=[Depends(rate_limit("leaderboard", 20, 86400))],
)
async def join_leaderboard(
    settings: EffectiveSettings, user: CurrentUser, session: DbSession
) -> LeaderboardOut:
    snap, game, _ = await _synced(session, settings, user.user_id)
    await game.join()
    result = await game.board(snap.today)
    await session.commit()
    return result


@router.post(
    "/me/leaderboard/name",
    response_model=LeaderboardOut,
    summary="Draw a new pseudonym",
    dependencies=[Depends(rate_limit("leaderboard", 20, 86400))],
)
async def rename_on_leaderboard(
    settings: EffectiveSettings, user: CurrentUser, session: DbSession
) -> LeaderboardOut:
    snap, game, _ = await _synced(session, settings, user.user_id)
    if await game.rename() is None:
        raise not_found("Leaderboard membership")
    result = await game.board(snap.today)
    await session.commit()
    return result


@router.delete(
    "/me/leaderboard",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Leave the leaderboard; your pseudonym and place are removed",
)
async def leave_leaderboard(user: CurrentUser, session: DbSession) -> None:
    await Gamification(session, user.user_id).leave()
    await session.commit()


@router.get(
    "/me/weekly-summary",
    response_model=WeeklySummaryOut,
    summary="Last week's (or this week's) practice, wins, mistakes and next focus",
)
async def my_weekly_summary(
    settings: EffectiveSettings,
    user: CurrentUser,
    session: DbSession,
    week: Literal["last", "current"] = "last",
) -> WeeklySummaryOut:
    result = await weekly_summary(session, settings, user.user_id, week)
    await session.commit()  # the goal history, if this was its first use
    return result


HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class ReminderSettingsIO(BaseModel):
    model_config = ConfigDict(extra="forbid")
    frequency: ReminderFrequency
    remind_at: str = Field(pattern=HHMM, description="Local time, 24-hour HH:MM")
    quiet_from: str = Field(pattern=HHMM)
    quiet_until: str = Field(pattern=HHMM)
    # Last week's summary every Monday (PRD ANL-FR-05). Left out: unchanged.
    weekly_summary: bool = True


def _settings_out(row: ReminderSettings) -> ReminderSettingsIO:
    return ReminderSettingsIO(
        frequency=row.frequency,
        remind_at=row.remind_at.strftime("%H:%M"),
        quiet_from=row.quiet_from.strftime("%H:%M"),
        quiet_until=row.quiet_until.strftime("%H:%M"),
        weekly_summary=row.weekly_summary,
    )


async def _save_settings(
    session: DbSession, user_id: uuid.UUID, values: dict[str, object]
) -> ReminderSettingsIO:
    stmt = insert(ReminderSettings).values(user_id=user_id, **values)
    await session.execute(
        stmt.on_conflict_do_update(
            index_elements=[ReminderSettings.user_id],
            set_={**values, "updated_at": datetime.now(UTC)},
        )
    )
    await session.commit()
    row = await session.get(ReminderSettings, user_id, populate_existing=True)
    assert row is not None  # noqa: S101 (just written)
    return _settings_out(row)


@router.get("/me/reminder-settings", response_model=ReminderSettingsIO)
async def get_reminder_settings(user: CurrentUser, session: DbSession) -> ReminderSettingsIO:
    return _settings_out(await reminder_settings(session, user.user_id))


@router.put("/me/reminder-settings", response_model=ReminderSettingsIO)
async def put_reminder_settings(
    body: ReminderSettingsIO, user: CurrentUser, session: DbSession
) -> ReminderSettingsIO:
    def hhmm(value: str) -> time:
        return time.fromisoformat(value)

    weekly = (
        body.weekly_summary
        if "weekly_summary" in body.model_fields_set
        else (await reminder_settings(session, user.user_id)).weekly_summary
    )
    return await _save_settings(
        session,
        user.user_id,
        {
            "frequency": body.frequency,
            "remind_at": hhmm(body.remind_at),
            "quiet_from": hhmm(body.quiet_from),
            "quiet_until": hhmm(body.quiet_until),
            "weekly_summary": weekly,
        },
    )


@router.post(
    "/me/reminder-settings/fewer",
    response_model=ReminderSettingsIO,
    summary="One tap: fewer learning reminders (every third day at most; off if already fewer)",
)
async def fewer_reminders(user: CurrentUser, session: DbSession) -> ReminderSettingsIO:
    current = await reminder_settings(session, user.user_id)
    frequency = (
        ReminderFrequency.FEWER
        if current.frequency is ReminderFrequency.DAILY
        else ReminderFrequency.OFF
    )
    return await _save_settings(
        session,
        user.user_id,
        {
            "frequency": frequency,
            "remind_at": current.remind_at,
            "quiet_from": current.quiet_from,
            "quiet_until": current.quiet_until,
            "weekly_summary": current.weekly_summary,
        },
    )
