"""In-app feedback and bug reports (docs/LAUNCH.md).

During the beta, learners send what's broken, confusing or wrong from any screen. Support and
AI-quality staff triage it. Only the page path is kept (never its query string, which could
hold tokens), with the app and its version.
"""

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator
from sqlalchemy import func, select

from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.modules.quality.models import Feedback, FeedbackApp, FeedbackKind, FeedbackStatus
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination, keyset_page
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1/feedback", tags=["quality"])
admin_router = APIRouter(prefix="/v1/admin/feedback", tags=["admin: quality"])
Triager = Annotated[AuthenticatedUser, Depends(require(Permission.FEEDBACK_TRIAGE))]


class FeedbackIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: FeedbackKind
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=2000)]
    page: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None
    app: FeedbackApp
    app_version: Annotated[str, StringConstraints(pattern=r"^[0-9A-Za-z.+-]{1,32}$")] | None = None

    @field_validator("page")
    @classmethod
    def path_only(cls, value: str | None) -> str | None:
        if not value:
            return None
        return value.split("?")[0].split("#")[0][:200] or None


class FeedbackSentOut(BaseModel):
    id: uuid.UUID
    status: FeedbackStatus


class FeedbackOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    user_id: uuid.UUID
    kind: FeedbackKind
    message: str
    page: str | None
    app: FeedbackApp
    app_version: str | None
    status: FeedbackStatus
    handled_by: uuid.UUID | None
    staff_note: str | None
    created_at: datetime


@router.post(
    "",
    response_model=FeedbackSentOut,
    status_code=status.HTTP_201_CREATED,
    summary="Send feedback or report a problem",
    dependencies=[Depends(rate_limit("feedback", 20, 3600))],
)
async def send_feedback(body: FeedbackIn, user: CurrentUser, session: DbSession) -> FeedbackSentOut:
    row = Feedback(user_id=user.user_id, **body.model_dump())
    session.add(row)
    await session.commit()
    return FeedbackSentOut(id=row.id, status=row.status)


class FeedbackCounts(BaseModel):
    new: int
    in_review: int


@admin_router.get("/counts", response_model=FeedbackCounts)
async def feedback_counts(_: Triager, session: DbSession) -> FeedbackCounts:
    rows = dict(
        (
            await session.execute(
                select(Feedback.status, func.count())
                .where(Feedback.status.in_([FeedbackStatus.NEW, FeedbackStatus.IN_REVIEW]))
                .group_by(Feedback.status)
            )
        ).all()
    )
    return FeedbackCounts(
        new=rows.get(FeedbackStatus.NEW, 0), in_review=rows.get(FeedbackStatus.IN_REVIEW, 0)
    )


@admin_router.get("", response_model=Page[FeedbackOut], summary="The feedback queue, newest first")
async def feedback_queue(
    _: Triager,
    session: DbSession,
    page: Pagination,
    status_filter: Annotated[FeedbackStatus | None, Query(alias="status")] = None,
    kind: FeedbackKind | None = None,
) -> Page[FeedbackOut]:
    stmt = select(Feedback)
    if status_filter is not None:
        stmt = stmt.where(Feedback.status == status_filter)
    if kind is not None:
        stmt = stmt.where(Feedback.kind == kind)
    rows, cursor = await keyset_page(session, stmt, [Feedback.created_at, Feedback.id], page)
    return Page(items=[FeedbackOut.model_validate(r) for r in rows], next_cursor=cursor)


class FeedbackTriageIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: FeedbackStatus
    staff_note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)] | None = (
        None
    )


@admin_router.patch("/{feedback_id}", response_model=FeedbackOut)
async def triage_feedback(
    feedback_id: uuid.UUID, body: FeedbackTriageIn, staff: Triager, session: DbSession
) -> FeedbackOut:
    row = await session.get(Feedback, feedback_id)
    if row is None:
        raise not_found("Feedback")
    row.status = body.status
    row.handled_by = staff.user_id
    if body.staff_note is not None:
        row.staff_note = body.staff_note or None
    await session.commit()
    await session.refresh(row)
    return FeedbackOut.model_validate(row)
