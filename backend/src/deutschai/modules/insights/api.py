"""Learner intelligence endpoints: the learner model, recommendations, practice sessions, and
the practice experiment's results for staff."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy import select

from deutschai.modules.content import public as content
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.modules.insights import experiment
from deutschai.modules.insights.models import Arm, ExperimentAssignment
from deutschai.modules.insights.schemas import (
    ArmResult,
    ExperimentReport,
    LearnerInsights,
    PracticeAnswerIn,
    PracticeCreate,
    PracticeItemOut,
    PracticeSessionOut,
    PracticeSummary,
    RecommendationOut,
)
from deutschai.modules.insights.service import InsightsService
from deutschai.modules.learning import public as learning
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession

ExperimentReader = Annotated[
    AuthenticatedUser, Depends(require(Permission.INSIGHTS_READ_EXPERIMENTS))
]
router = APIRouter(prefix="/v1", tags=["learner intelligence"])
admin_router = APIRouter(prefix="/v1/admin/insights", tags=["admin: learner intelligence"])


def _settings(request: Request) -> Settings:
    settings: Settings = request.app.state.settings
    return settings


@router.get(
    "/insights",
    response_model=LearnerInsights,
    summary="Your learner model: mastery, weak points, words, goals and forecast",
)
async def insights(request: Request, user: CurrentUser, session: DbSession) -> LearnerInsights:
    result = await InsightsService(session, user.user_id, _settings(request)).insights()
    await session.commit()  # the experiment arm, if this was the first exposure
    return result


@router.get(
    "/insights/recommendations",
    response_model=list[RecommendationOut],
    summary="What to do next, each with the reason and the evidence behind it",
)
async def recommendations(
    request: Request, user: CurrentUser, session: DbSession
) -> list[RecommendationOut]:
    result = await InsightsService(session, user.user_id, _settings(request)).recommendations()
    await session.commit()  # the experiment arm, if this was the first exposure
    return result


@router.post(
    "/practice-sessions",
    response_model=PracticeSessionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Start an ungraded practice session from exercises you have done",
)
async def create_practice(
    body: PracticeCreate, request: Request, user: CurrentUser, session: DbSession
) -> PracticeSessionOut:
    return await InsightsService(session, user.user_id, _settings(request)).create_practice(
        body.topic_id
    )


@router.get("/practice-sessions", response_model=list[PracticeSummary])
async def recent_practice(
    request: Request, user: CurrentUser, session: DbSession
) -> list[PracticeSummary]:
    rows = await InsightsService(session, user.user_id, _settings(request)).recent_practice()
    return [PracticeSummary.model_validate(r) for r in rows]


@router.get("/practice-sessions/{session_id}", response_model=PracticeSessionOut)
async def practice_session(
    session_id: uuid.UUID, request: Request, user: CurrentUser, session: DbSession
) -> PracticeSessionOut:
    return await InsightsService(session, user.user_id, _settings(request)).practice_session(
        session_id
    )


@router.post(
    "/practice-sessions/{session_id}/items/{item_id}/answer",
    response_model=PracticeItemOut,
    summary="Answer one practice question; it is checked at once",
)
async def answer_practice(
    session_id: uuid.UUID,
    item_id: uuid.UUID,
    body: PracticeAnswerIn,
    request: Request,
    user: CurrentUser,
    session: DbSession,
) -> PracticeItemOut:
    return await InsightsService(session, user.user_id, _settings(request)).answer(
        session_id, item_id, body.response
    )


@admin_router.get(
    "/experiments/practice",
    response_model=ExperimentReport,
    summary="Results of the personalised-practice experiment (aggregates only)",
)
async def experiment_report(
    request: Request, staff: ExperimentReader, session: DbSession
) -> ExperimentReport:
    assignments = list(
        (
            await session.scalars(
                select(ExperimentAssignment).where(
                    ExperimentAssignment.experiment == experiment.EXPERIMENT
                )
            )
        ).all()
    )
    outcomes: dict[Arm, list[float]] = {Arm.PERSONALISED: [], Arm.GENERAL: []}
    assigned: dict[Arm, int] = {Arm.PERSONALISED: 0, Arm.GENERAL: 0}
    for a in assignments:
        assigned[a.arm] += 1
        graded = await learning.answer_evidence(session, a.user_id, since=a.assigned_at)
        tags = await content.question_tags(session, [g.question_id for g in graded])
        value, _ = experiment.outcome(
            a.assigned_at,
            a.baseline.get("weak_topic_ids", []),
            [
                experiment.GradedAnswer(
                    tags[g.question_id].grammar_topic_id, g.is_correct, g.answered_at
                )
                for g in graded
                if g.question_id in tags
            ],
        )
        if value is not None:
            outcomes[a.arm].append(value)
    result = experiment.compare(outcomes[Arm.PERSONALISED], outcomes[Arm.GENERAL])
    return ExperimentReport(
        experiment=experiment.EXPERIMENT,
        enabled=_settings(request).practice_experiment_enabled,
        design=(experiment.__doc__ or "").strip(),
        arms=[
            ArmResult(
                arm=arm,
                assigned=assigned[arm],
                with_outcome=len(outcomes[arm]),
                mean_outcome=(
                    round(sum(outcomes[arm]) / len(outcomes[arm]), 4) if outcomes[arm] else None
                ),
            )
            for arm in (Arm.PERSONALISED, Arm.GENERAL)
        ],
        difference=result.difference,
        ci_low=result.ci_low,
        ci_high=result.ci_high,
        p_value=result.p_value,
        conclusion=result.conclusion,
    )
