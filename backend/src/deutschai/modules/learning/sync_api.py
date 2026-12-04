"""Offline learning: uploading events queued on a device (ADR-014, docs/OFFLINE.md)."""

from fastapi import APIRouter

from deutschai.modules.identity import CurrentUser
from deutschai.modules.learning.sync import EventsIn, EventsOut, SyncService
from deutschai.platform.db import DbSession

router = APIRouter(prefix="/v1/sync", tags=["offline"])


@router.post(
    "/events",
    response_model=EventsOut,
    summary="Upload learning events made offline (each applied once, in the order they happened)",
)
async def upload_events(body: EventsIn, user: CurrentUser, session: DbSession) -> EventsOut:
    return await SyncService(session, user.user_id).apply(body)
