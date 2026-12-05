import uuid
from typing import Annotated

from fastapi import APIRouter, Query, Response, status

from deutschai.modules.content import public as content
from deutschai.modules.content.models import ErrorCategory
from deutschai.modules.identity import CurrentUser
from deutschai.modules.learning.repository import LearningRepository
from deutschai.modules.learning.schemas import (
    AttemptOut,
    AttemptStart,
    AttemptSubmit,
    MistakeOut,
    MistakeSummaryItem,
    ProgressIn,
    ProgressOut,
    SessionOut,
    SessionStart,
)
from deutschai.modules.learning.service import LearningService
from deutschai.platform.db import DbSession
from deutschai.platform.errors import conflict, not_found
from deutschai.platform.pagination import Page, Pagination

router = APIRouter(prefix="/v1", tags=["learning"])


def _repo(session: DbSession, user: CurrentUser) -> LearningRepository:
    return LearningRepository(session, user.user_id)


# --- learning sessions -----------------------------------------------------------------------


@router.post("/learning-sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
async def start_session(payload: SessionStart, user: CurrentUser, session: DbSession) -> SessionOut:
    row = await _repo(session, user).start_session(payload.client)
    await session.commit()
    return SessionOut.model_validate(row)


@router.post("/learning-sessions/{session_id}/end", response_model=SessionOut)
async def end_session(session_id: uuid.UUID, user: CurrentUser, session: DbSession) -> SessionOut:
    repo = _repo(session, user)
    row = await repo.get_session(session_id)
    if row is None:
        raise not_found("Learning session")
    if row.ended_at is not None:
        raise conflict("session_already_ended", "This learning session has already ended")
    row = await repo.end_session(row)
    await session.commit()
    return SessionOut.model_validate(row)


@router.get("/learning-sessions", response_model=Page[SessionOut])
async def list_sessions(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[SessionOut]:
    rows, cursor = await _repo(session, user).list_sessions(page)
    return Page(items=[SessionOut.model_validate(r) for r in rows], next_cursor=cursor)


# --- attempts --------------------------------------------------------------------------------


@router.post(
    "/exercises/{exercise_id}/attempts",
    response_model=AttemptOut,
    status_code=status.HTTP_201_CREATED,
    responses={200: {"description": "An unfinished attempt already existed and is returned"}},
)
async def start_attempt(
    exercise_id: uuid.UUID,
    payload: AttemptStart,
    user: CurrentUser,
    session: DbSession,
    response: Response,
) -> AttemptOut:
    service = LearningService(_repo(session, user))
    attempt, created = await service.start_attempt(exercise_id, payload.session_id)
    await session.commit()
    if not created:
        response.status_code = status.HTTP_200_OK
    return await service.view(attempt)


@router.post("/attempts/{attempt_id}/submit", response_model=AttemptOut)
async def submit_attempt(
    attempt_id: uuid.UUID, payload: AttemptSubmit, user: CurrentUser, session: DbSession
) -> AttemptOut:
    result = await LearningService(_repo(session, user)).submit(attempt_id, payload.responses)
    await session.commit()
    return result


@router.get("/attempts/{attempt_id}", response_model=AttemptOut)
async def get_attempt(attempt_id: uuid.UUID, user: CurrentUser, session: DbSession) -> AttemptOut:
    repo = _repo(session, user)
    attempt = await repo.get_attempt(attempt_id)
    if attempt is None:
        raise not_found("Attempt")
    return await LearningService(repo).view(attempt)


@router.get("/attempts", response_model=Page[AttemptOut])
async def list_attempts(
    user: CurrentUser,
    session: DbSession,
    page: Pagination,
    exercise_id: Annotated[uuid.UUID | None, Query()] = None,
) -> Page[AttemptOut]:
    repo = _repo(session, user)
    rows, cursor = await repo.list_attempts(page, exercise_id)
    service = LearningService(repo)
    return Page(items=[await service.view(r) for r in rows], next_cursor=cursor)


# --- lesson progress -------------------------------------------------------------------------


@router.get("/progress/lessons", response_model=Page[ProgressOut])
async def list_progress(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[ProgressOut]:
    rows, cursor = await _repo(session, user).list_progress(page)
    return Page(items=[ProgressOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.put(
    "/progress/lessons/{lesson_id}",
    response_model=ProgressOut,
    summary="Report lesson progress (never moves backwards)",
)
async def put_progress(
    lesson_id: uuid.UUID, payload: ProgressIn, user: CurrentUser, session: DbSession
) -> ProgressOut:
    if not await content.lesson_is_visible(session, lesson_id):
        raise not_found("Lesson")
    row = await _repo(session, user).record_progress(
        lesson_id, payload.status, payload.progress_percent
    )
    await session.commit()
    return ProgressOut.model_validate(row)


# --- mistakes --------------------------------------------------------------------------------


@router.get("/mistakes", response_model=Page[MistakeOut])
async def list_mistakes(
    user: CurrentUser,
    session: DbSession,
    page: Pagination,
    category: Annotated[ErrorCategory | None, Query()] = None,
    unresolved: Annotated[bool, Query(description="Only mistakes not yet resolved")] = False,
) -> Page[MistakeOut]:
    rows, cursor = await _repo(session, user).list_mistakes(page, category, unresolved)
    return Page(items=[MistakeOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/mistakes/summary", response_model=list[MistakeSummaryItem])
async def mistake_summary(user: CurrentUser, session: DbSession) -> list[MistakeSummaryItem]:
    rows = await _repo(session, user).mistake_summary()
    return [
        MistakeSummaryItem(category=c, unresolved=u, total=t, last_14_days=r, previous_14_days=p)
        for c, u, t, r, p in rows
    ]


@router.post("/mistakes/{mistake_id}/resolve", response_model=MistakeOut)
async def resolve_mistake(
    mistake_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> MistakeOut:
    row = await _repo(session, user).resolve_mistake(mistake_id)
    if row is None:
        raise not_found("Mistake")
    await session.commit()
    return MistakeOut.model_validate(row)
