"""Reports on AI answers (PRD CMS-FR-12, docs/OPERATIONS.md).

Learners report a tutor answer, writing feedback or speaking feedback that looks wrong. The
report keeps a snapshot of the answer and how it was made, so reviewers see exactly what the
learner saw even after prompts or models change. Reviewers triage, record the fix, and may
reply; the reply reaches the learner as a notification.
"""

import uuid
from collections.abc import Awaitable, Callable
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.engagement.public import notify_in_app
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.modules.quality.models import AIReport, ReportCategory, ReportFeature, ReportStatus
from deutschai.modules.speech import public as speech_public
from deutschai.modules.tutor import public as tutor_public
from deutschai.modules.writing import public as writing_public
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.pagination import Page, Pagination, keyset_page
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1/reports", tags=["quality"])
admin_router = APIRouter(prefix="/v1/admin/quality/reports", tags=["admin: quality"])
Reviewer = Annotated[AuthenticatedUser, Depends(require(Permission.QUALITY_REVIEW))]

CONTEXT: dict[
    ReportFeature,
    Callable[[AsyncSession, uuid.UUID, uuid.UUID], Awaitable[dict[str, Any] | None]],
] = {
    ReportFeature.TUTOR: tutor_public.report_context,
    ReportFeature.WRITING: writing_public.report_context,
    ReportFeature.SPEAKING: speech_public.report_context,
}


class ReportIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    feature: ReportFeature
    source_id: uuid.UUID = Field(description="The tutor message, writing submission or attempt")
    category: ReportCategory
    comment: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None


class MyReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    feature: ReportFeature
    source_id: uuid.UUID
    category: ReportCategory
    comment: str | None
    status: ReportStatus
    reply: str | None
    replied_at: datetime | None
    created_at: datetime


class ReportOut(MyReportOut):
    user_id: uuid.UUID
    context: dict[str, Any]
    handled_by: uuid.UUID | None
    resolution_note: str | None
    fix_link: str | None
    updated_at: datetime


@router.post(
    "",
    response_model=MyReportOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("ai_reports", 30, 3600))],
)
async def report(body: ReportIn, user: CurrentUser, session: DbSession) -> MyReportOut:
    """Report an AI answer that looks wrong. One report per answer."""
    context = await CONTEXT[body.feature](session, user.user_id, body.source_id)
    if context is None:
        raise not_found("Answer")
    existing = await session.scalar(
        select(AIReport.id).where(
            AIReport.user_id == user.user_id,
            AIReport.feature == body.feature,
            AIReport.source_id == body.source_id,
        )
    )
    if existing is not None:
        raise conflict("already_reported", "You've already reported this answer")
    row = AIReport(
        user_id=user.user_id,
        feature=body.feature,
        source_id=body.source_id,
        category=body.category,
        comment=body.comment or None,
        context=context,
    )
    session.add(row)
    await session.commit()
    await session.refresh(row)
    return MyReportOut.model_validate(row)


@router.get("", response_model=Page[MyReportOut], summary="Your reports and any replies")
async def my_reports(user: CurrentUser, session: DbSession, page: Pagination) -> Page[MyReportOut]:
    rows, cursor = await keyset_page(
        session,
        select(AIReport).where(AIReport.user_id == user.user_id),
        [AIReport.created_at, AIReport.id],
        page,
    )
    return Page(items=[MyReportOut.model_validate(r) for r in rows], next_cursor=cursor)


class QueueCounts(BaseModel):
    new: int
    in_review: int


@admin_router.get("/counts", response_model=QueueCounts)
async def queue_counts(_: Reviewer, session: DbSession) -> QueueCounts:
    rows = dict(
        (
            await session.execute(
                select(AIReport.status, func.count())
                .where(AIReport.status.in_([ReportStatus.NEW, ReportStatus.IN_REVIEW]))
                .group_by(AIReport.status)
            )
        ).all()
    )
    return QueueCounts(
        new=rows.get(ReportStatus.NEW, 0), in_review=rows.get(ReportStatus.IN_REVIEW, 0)
    )


@admin_router.get("", response_model=Page[ReportOut])
async def queue(
    _: Reviewer,
    session: DbSession,
    page: Pagination,
    status_filter: Annotated[ReportStatus | None, Query(alias="status")] = None,
    feature: ReportFeature | None = None,
) -> Page[ReportOut]:
    stmt = select(AIReport)
    if status_filter is not None:
        stmt = stmt.where(AIReport.status == status_filter)
    if feature is not None:
        stmt = stmt.where(AIReport.feature == feature)
    rows, cursor = await keyset_page(session, stmt, [AIReport.created_at, AIReport.id], page)
    return Page(items=[ReportOut.model_validate(r) for r in rows], next_cursor=cursor)


async def _get(session: AsyncSession, report_id: uuid.UUID) -> AIReport:
    row = await session.get(AIReport, report_id)
    if row is None:
        raise not_found("Report")
    return row


@admin_router.get("/{report_id}", response_model=ReportOut)
async def get_report(report_id: uuid.UUID, _: Reviewer, session: DbSession) -> ReportOut:
    return ReportOut.model_validate(await _get(session, report_id))


class TriageIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    status: ReportStatus
    resolution_note: (
        Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)] | None
    ) = None
    fix_link: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None


CLOSED = {ReportStatus.FIXED, ReportStatus.NOT_A_PROBLEM, ReportStatus.DUPLICATE}


@admin_router.patch("/{report_id}", response_model=ReportOut)
async def triage(
    report_id: uuid.UUID, body: TriageIn, reviewer: Reviewer, session: DbSession
) -> ReportOut:
    """Move a report through the queue. Closing it needs a note on what was done."""
    row = await _get(session, report_id)
    if body.status in CLOSED and not (body.resolution_note or row.resolution_note):
        raise AppError(
            status=400,
            code="resolution_note_required",
            title="Say what was done before closing the report",
        )
    row.status = body.status
    row.handled_by = reviewer.user_id
    if body.resolution_note is not None:
        row.resolution_note = body.resolution_note
    if body.fix_link is not None:
        row.fix_link = body.fix_link or None
    await session.commit()
    await session.refresh(row)
    return ReportOut.model_validate(row)


class ReplyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=1000)]


FEATURE_NAMES = {
    ReportFeature.TUTOR: "tutor answer",
    ReportFeature.WRITING: "writing feedback",
    ReportFeature.SPEAKING: "speaking feedback",
}


@admin_router.post("/{report_id}/reply", response_model=ReportOut)
async def reply(
    report_id: uuid.UUID, body: ReplyIn, reviewer: Reviewer, session: DbSession
) -> ReportOut:
    """Reply to the learner once; they get it as a notification."""
    row = await _get(session, report_id)
    if row.reply is not None:
        raise conflict("already_replied", "This report already has a reply")
    row.reply = body.text
    row.replied_at = datetime.now(UTC)
    row.handled_by = reviewer.user_id
    await notify_in_app(
        session,
        row.user_id,
        title=f"About the {FEATURE_NAMES[row.feature]} you reported",
        body=body.text,
        kind="report_reply",
    )
    await session.commit()
    await session.refresh(row)
    return ReportOut.model_validate(row)
