"""The learning engine's endpoints: answering questions one by one, completing lessons,
vocabulary review (spaced repetition), word collections and the learner's history."""

import uuid
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, Query, Response, status

from deutschai.modules.identity import CurrentUser
from deutschai.modules.learning.models import CardKind
from deutschai.modules.learning.repository import LearningRepository
from deutschai.modules.learning.review import (
    CollectionRepository,
    HistoryRepository,
    ReviewRepository,
)
from deutschai.modules.learning.schemas import (
    AddCardsIn,
    AddCardsOut,
    AnswerCardIn,
    AnswerResult,
    CardOut,
    CardResult,
    CollectionDetail,
    CollectionIn,
    CollectionOut,
    CollectionWordsIn,
    History,
    LessonCompletion,
    ResponseIn,
    ReviewStats,
)
from deutschai.modules.learning.service import LearningService
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, not_found

router = APIRouter(prefix="/v1")


def time_zone(
    tz: Annotated[str, Query(max_length=64, description="IANA time zone, for 'today'")] = "UTC",
) -> ZoneInfo:
    try:
        return ZoneInfo(tz)
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise AppError(status=400, code="invalid_time_zone", title="Unknown time zone") from exc


TimeZone = Annotated[ZoneInfo, Depends(time_zone)]


# --- quizzes and lessons ---------------------------------------------------------------------


@router.post(
    "/attempts/{attempt_id}/answers",
    response_model=AnswerResult,
    tags=["learning"],
    summary="Answer one question and get feedback",
)
async def answer_question(
    attempt_id: uuid.UUID, payload: ResponseIn, user: CurrentUser, session: DbSession
) -> AnswerResult:
    result = await LearningService(LearningRepository(session, user.user_id)).answer(
        attempt_id, payload.question_id, payload.response
    )
    await session.commit()
    return result


@router.post(
    "/lessons/{lesson_id}/complete",
    response_model=LessonCompletion,
    tags=["learning"],
    summary="Complete a lesson (its exercises must be passed)",
)
async def complete_lesson(
    lesson_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> LessonCompletion:
    result = await LearningService(LearningRepository(session, user.user_id)).complete_lesson(
        lesson_id
    )
    await session.commit()
    return result


# --- vocabulary review -------------------------------------------------------------------------


@router.post(
    "/review/cards", response_model=AddCardsOut, tags=["review"], summary="Study these words"
)
async def add_cards(payload: AddCardsIn, user: CurrentUser, session: DbSession) -> AddCardsOut:
    added = await ReviewRepository(session, user.user_id).add_cards(payload.vocabulary_item_ids)
    await session.commit()
    return AddCardsOut(added=added)


@router.get(
    "/review/cards", response_model=list[CardOut], tags=["review"], summary="Cards for words"
)
async def cards_for_words(
    user: CurrentUser,
    session: DbSession,
    vocabulary_item_id: Annotated[list[uuid.UUID], Query(min_length=1, max_length=100)],
) -> list[CardOut]:
    return await ReviewRepository(session, user.user_id).cards_for_words(vocabulary_item_id)


@router.get("/review/queue", response_model=list[CardOut], tags=["review"], summary="Cards due now")
async def review_queue(
    user: CurrentUser,
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    kind: CardKind | None = None,
) -> list[CardOut]:
    return await ReviewRepository(session, user.user_id).due(limit, kind)


@router.post("/review/cards/{card_id}/answer", response_model=CardResult, tags=["review"])
async def answer_card(
    card_id: uuid.UUID, payload: AnswerCardIn, user: CurrentUser, session: DbSession
) -> CardResult:
    result = await ReviewRepository(session, user.user_id).answer(
        card_id, payload.rating, payload.article.value if payload.article else None
    )
    await session.commit()
    return result


@router.delete(
    "/review/cards/{card_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["review"],
    summary="Stop reviewing a card",
)
async def remove_card(card_id: uuid.UUID, user: CurrentUser, session: DbSession) -> Response:
    if not await ReviewRepository(session, user.user_id).remove_card(card_id):
        raise not_found("Card")
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/review/stats", response_model=ReviewStats, tags=["review"])
async def review_stats(user: CurrentUser, session: DbSession, tz: TimeZone) -> ReviewStats:
    return await ReviewRepository(session, user.user_id).stats(tz)


# --- collections -------------------------------------------------------------------------------


@router.get("/collections", response_model=list[CollectionOut], tags=["collections"])
async def list_collections(user: CurrentUser, session: DbSession) -> list[CollectionOut]:
    return await CollectionRepository(session, user.user_id).all()


@router.post(
    "/collections",
    response_model=CollectionOut,
    status_code=status.HTTP_201_CREATED,
    tags=["collections"],
)
async def create_collection(
    payload: CollectionIn, user: CurrentUser, session: DbSession
) -> CollectionOut:
    row = await CollectionRepository(session, user.user_id).create(payload.name)
    await session.commit()
    return row


@router.get("/collections/{collection_id}", response_model=CollectionDetail, tags=["collections"])
async def get_collection(
    collection_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> CollectionDetail:
    return await CollectionRepository(session, user.user_id).detail(collection_id)


@router.patch("/collections/{collection_id}", response_model=CollectionOut, tags=["collections"])
async def rename_collection(
    collection_id: uuid.UUID, payload: CollectionIn, user: CurrentUser, session: DbSession
) -> CollectionOut:
    row = await CollectionRepository(session, user.user_id).rename(collection_id, payload.name)
    await session.commit()
    return row


@router.delete(
    "/collections/{collection_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["collections"]
)
async def delete_collection(
    collection_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> Response:
    await CollectionRepository(session, user.user_id).delete(collection_id)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/collections/{collection_id}/words", response_model=CollectionDetail, tags=["collections"]
)
async def add_collection_words(
    collection_id: uuid.UUID, payload: CollectionWordsIn, user: CurrentUser, session: DbSession
) -> CollectionDetail:
    detail = await CollectionRepository(session, user.user_id).add_words(
        collection_id, payload.vocabulary_item_ids
    )
    await session.commit()
    return detail


@router.delete(
    "/collections/{collection_id}/words/{vocabulary_item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["collections"],
)
async def remove_collection_word(
    collection_id: uuid.UUID, vocabulary_item_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> Response:
    await CollectionRepository(session, user.user_id).remove_word(collection_id, vocabulary_item_id)
    await session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- history -----------------------------------------------------------------------------------


@router.get("/history", response_model=History, tags=["learning"], summary="Your learning history")
async def history(
    user: CurrentUser,
    session: DbSession,
    tz: TimeZone,
    days: Annotated[int, Query(ge=1, le=365)] = 30,
) -> History:
    return await HistoryRepository(session, user.user_id).history(tz, days)
