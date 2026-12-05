"""Writing endpoints: tasks, rubrics, and evaluated submissions."""

import uuid

from fastapi import APIRouter, Depends, status

from deutschai.modules.ai import AI
from deutschai.modules.billing.public import Meter
from deutschai.modules.identity import CurrentUser
from deutschai.modules.writing.catalog import catalog
from deutschai.modules.writing.schemas import (
    RubricOut,
    SubmissionCreate,
    SubmissionOut,
    SubmissionSummary,
    WritingTaskOut,
)
from deutschai.modules.writing.service import WritingService, rubric_out, task_out
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.request_context import current_request_id
from deutschai.platform.runtime import feature
from deutschai.platform.types import CefrLevel

router = APIRouter(
    prefix="/v1/writing", tags=["writing"], dependencies=[Depends(feature("writing"))]
)


@router.get(
    "/tasks", response_model=list[WritingTaskOut], summary="Writing tasks, everyday and exam-style"
)
async def list_tasks(
    user: CurrentUser, exam: str | None = None, level: CefrLevel | None = None
) -> list[WritingTaskOut]:
    cat = catalog()
    return [
        task_out(t, cat)
        for t in cat.tasks.values()
        if (exam is None or t.exam == exam) and (level is None or t.level == level)
    ]


@router.get("/rubrics/{rubric_id}/{version}", response_model=RubricOut)
async def get_rubric(rubric_id: str, version: int, user: CurrentUser) -> RubricOut:
    rubric = catalog().rubrics.get(f"{rubric_id}@{version}")
    if rubric is None:
        raise not_found("Rubric")
    return rubric_out(rubric)


@router.post(
    "/submissions",
    response_model=SubmissionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a text: it is evaluated on the task's rubric (takes some seconds)",
)
async def submit(
    body: SubmissionCreate, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> SubmissionOut:
    service = WritingService(session, ai, user.user_id, current_request_id(), meter=meter)
    return await service.submit(body.task_id, body.text, body.text_type, body.parent_id)


@router.get("/submissions", response_model=Page[SubmissionSummary])
async def history(
    user: CurrentUser, session: DbSession, ai: AI, page: Pagination
) -> Page[SubmissionSummary]:
    items, cursor = await WritingService(session, ai, user.user_id).history(page)
    return Page(items=items, next_cursor=cursor)


@router.get("/submissions/{submission_id}", response_model=SubmissionOut)
async def get_submission(
    submission_id: uuid.UUID, user: CurrentUser, session: DbSession, ai: AI
) -> SubmissionOut:
    return await WritingService(session, ai, user.user_id).get(submission_id)


@router.delete("/submissions/{submission_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_submission(
    submission_id: uuid.UUID, user: CurrentUser, session: DbSession, ai: AI
) -> None:
    await WritingService(session, ai, user.user_id).delete(submission_id)
