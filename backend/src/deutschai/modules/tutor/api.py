"""AI tutor endpoints: scenarios, conversations, tools and streamed role-play turns."""

import asyncio
import contextlib
import json
import uuid
from collections.abc import AsyncIterator
from typing import Any

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from deutschai.modules.ai import AI, TaskResult
from deutschai.modules.ai.outputs import Correction
from deutschai.modules.billing.public import Meter, UsageMeter
from deutschai.modules.identity import CurrentUser
from deutschai.modules.tutor.graph_rag import KnowledgeGraphOut, retrieve_knowledge_graph
from deutschai.modules.tutor.models import MessageKind, MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from deutschai.modules.tutor.scenarios import scenarios
from deutschai.modules.tutor.schemas import (
    ConversationCreate,
    ConversationOut,
    CorrectIn,
    ExercisesIn,
    GrammarIn,
    MessageOut,
    PhraseOut,
    ScenarioOut,
    SendMessageIn,
    SentenceIn,
    TeachingContext,
    ToolResultOut,
    TranslateIn,
    WordIn,
)
from deutschai.modules.tutor.service import (
    LANGUAGE_NAMES,
    Turn,
    TutorService,
    message_out,
)
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, not_found
from deutschai.platform.logging import get_logger
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.request_context import current_request_id
from deutschai.platform.runtime import feature

log = get_logger("deutschai.tutor")
router = APIRouter(prefix="/v1/ai", tags=["ai tutor"], dependencies=[Depends(feature("tutor"))])
# How long a role-play turn waits for its correction after the reply has finished.
FEEDBACK_WAIT_S = 45.0


# --- scenarios and context -------------------------------------------------------------------


@router.get("/scenarios", response_model=list[ScenarioOut], summary="Conversation scenarios")
async def list_scenarios(user: CurrentUser) -> list[ScenarioOut]:
    return [
        ScenarioOut(
            code=s.code,
            title=s.title,
            summary=s.summary.strip(),
            tutor_role=s.tutor_role,
            learner_role=s.learner_role,
            goals=s.goals,
            phrases=[PhraseOut(german=p.german, english=p.english) for p in s.phrases],
            min_level=s.min_level,
            reviewed=s.reviewed_by is not None,
        )
        for s in scenarios().values()
    ]


@router.get(
    "/tutor/context",
    response_model=TeachingContext,
    summary="The level and explanation language the tutor adapts to",
)
async def teaching_context(user: CurrentUser, session: DbSession, ai: AI) -> TeachingContext:
    prefs = await TutorService(session, ai, user.user_id).preferences()
    return TeachingContext(
        level=prefs.level,
        level_is_known=prefs.level_is_known,
        explanation_language=prefs.explanation_language,
    )


@router.get(
    "/tutor/knowledge-graph",
    response_model=KnowledgeGraphOut,
    summary="Query the German linguistic GraphRAG knowledge graph powering the AI tutor",
)
async def knowledge_graph(
    user: CurrentUser,
    session: DbSession,
    ai: AI,
    q: str = "",
) -> KnowledgeGraphOut:
    prefs = await TutorService(session, ai, user.user_id).preferences()
    return await retrieve_knowledge_graph(session, q, level=prefs.level.value)


# --- conversations ---------------------------------------------------------------------------


@router.get(
    "/conversations", response_model=Page[ConversationOut], summary="Your AI tutor conversations"
)
async def list_conversations(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[ConversationOut]:
    rows, cursor = await TutorRepository(session, user.user_id).list_conversations(page)
    return Page(items=[ConversationOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.post(
    "/conversations",
    response_model=ConversationOut,
    status_code=status.HTTP_201_CREATED,
    summary="Start a role play in a scenario, or an 'Ask the tutor' conversation",
)
async def create_conversation(
    body: ConversationCreate, user: CurrentUser, session: DbSession, ai: AI
) -> ConversationOut:
    conversation = await TutorService(session, ai, user.user_id).create_conversation(
        body.mode, body.scenario_code
    )
    return ConversationOut.model_validate(conversation)


@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
async def get_conversation(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> ConversationOut:
    row = await TutorRepository(session, user.user_id).get_conversation(conversation_id)
    if row is None:
        raise not_found("Conversation")
    return ConversationOut.model_validate(row)


@router.get("/conversations/{conversation_id}/messages", response_model=Page[MessageOut])
async def list_messages(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession, page: Pagination
) -> Page[MessageOut]:
    repo = TutorRepository(session, user.user_id)
    if await repo.get_conversation(conversation_id) is None:
        raise not_found("Conversation")
    rows, cursor = await repo.list_messages(conversation_id, page)
    return Page(items=[message_out(m) for m in rows], next_cursor=cursor)


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation and all its messages",
)
async def delete_conversation(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> None:
    if not await TutorRepository(session, user.user_id).delete_conversation(conversation_id):
        raise not_found("Conversation")
    await session.commit()


# --- tools -----------------------------------------------------------------------------------


async def _tool(
    service: TutorService,
    name: str,
    text: str,
    conversation_id: uuid.UUID | None,
    **kwargs: Any,
) -> ToolResultOut:
    conversation, request, answer = await service.run_tool(name, text, conversation_id, **kwargs)
    return ToolResultOut(
        conversation=ConversationOut.model_validate(conversation),
        request=message_out(request),
        answer=message_out(answer),
    )


def _service(
    session: AsyncSession, ai: Any, user: Any, meter: UsageMeter | None = None
) -> TutorService:
    return TutorService(session, ai, user.user_id, current_request_id(), meter=meter)


@router.post("/tutor/correct", response_model=ToolResultOut, summary="Correct a German sentence")
async def correct(
    body: CorrectIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    return await _tool(
        _service(session, ai, user, meter), "correct", body.text, body.conversation_id
    )


@router.post(
    "/tutor/explain-grammar", response_model=ToolResultOut, summary="Explain a grammar point"
)
async def explain_grammar(
    body: GrammarIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    return await _tool(
        _service(session, ai, user, meter), "grammar", body.question, body.conversation_id
    )


@router.post(
    "/tutor/translate",
    response_model=ToolResultOut,
    summary="Translate to or from German, with teaching notes",
)
async def translate(
    body: TranslateIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    service = _service(session, ai, user, meter)
    language = LANGUAGE_NAMES[(await service.preferences()).explanation_language]
    direction = (
        f"from {language} into German"
        if body.direction == "to_german"
        else f"from German into {language}"
    )
    return await _tool(
        service,
        "translate",
        body.text,
        body.conversation_id,
        options={"direction": body.direction},
        extra_variables={"direction": direction},
    )


@router.post(
    "/tutor/explain-word",
    response_model=ToolResultOut,
    summary="Explain a German word, beside reviewed DeutschAI vocabulary when it exists",
)
async def explain_word(
    body: WordIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    return await _tool(_service(session, ai, user, meter), "word", body.word, body.conversation_id)


@router.post(
    "/tutor/build-sentence",
    response_model=ToolResultOut,
    summary="Build German sentences from what you want to say",
)
async def build_sentence(
    body: SentenceIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    return await _tool(
        _service(session, ai, user, meter), "sentence", body.idea, body.conversation_id
    )


@router.post(
    "/tutor/exercises",
    response_model=ToolResultOut,
    summary="Practice exercises on a topic (ungraded, no points)",
)
async def exercises(
    body: ExercisesIn, user: CurrentUser, session: DbSession, ai: AI, meter: Meter
) -> ToolResultOut:
    return await _tool(
        _service(session, ai, user, meter), "exercises", body.topic, body.conversation_id
    )


# --- role play -------------------------------------------------------------------------------

STREAM_DOC = """Server-sent events, in this order:

- `message`: the learner's saved message (MessageOut)
- `delta`: `{"text": ...}`, the tutor's reply as it is written (many)
- `reply`: the tutor's saved reply (MessageOut)
- `feedback`: the saved correction of the learner's message (MessageOut, kind `correction`),
  or `feedback_unavailable` if it could not be made (the reply is kept)
- `error`: problem details if the reply failed after it started; nothing more is stored
- `done`

Errors before the reply starts (limits, no provider, the scaffolding rule) are normal
problem-details responses, and nothing is stored."""


@router.post(
    "/conversations/{conversation_id}/messages",
    summary="Send a role-play message; the reply is streamed",
    description=STREAM_DOC,
    response_class=StreamingResponse,
    responses={200: {"content": {"text/event-stream": {"schema": {"type": "string"}}}}},
)
async def send_message(
    conversation_id: uuid.UUID,
    body: SendMessageIn,
    request: Request,
    user: CurrentUser,
    session: DbSession,
    ai: AI,
    meter: Meter,
) -> StreamingResponse:
    turn = await _service(session, ai, user, meter).start_turn(conversation_id, body.text)
    sessionmaker = request.app.state.database.sessionmaker
    return StreamingResponse(
        turn_events(turn, sessionmaker, user.user_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def sse(event: str, data: Any) -> str:
    if isinstance(data, MessageOut):
        data = data.model_dump(mode="json")
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _problem(exc: AppError) -> dict[str, Any]:
    body: dict[str, Any] = {
        "type": f"https://errors.deutschai.app/{exc.code}",
        "title": exc.title,
        "status": exc.status,
        "code": exc.code,
        "correlation_id": current_request_id(),
    }
    if exc.detail:
        body["detail"] = exc.detail
    return body


async def turn_events(
    turn: Turn, sessionmaker: async_sessionmaker[AsyncSession], user_id: uuid.UUID
) -> AsyncIterator[str]:
    try:
        yield sse("message", message_out(turn.message))
        result: TaskResult | None = None
        item = turn.first
        try:
            while True:
                if isinstance(item, TaskResult):
                    result = item
                    break
                yield sse("delta", {"text": item})
                item = await anext(turn.rest)
        except AppError as exc:
            yield sse("error", _problem(exc))
            return
        if not result.text.strip():
            yield sse(
                "error",
                _problem(
                    AppError(
                        status=502,
                        code="ai_empty_answer",
                        title="The tutor didn't answer",
                        detail="Please send your message again.",
                    )
                ),
            )
            return
        async with sessionmaker() as session:
            reply = await TutorRepository(session, user_id).add_message(
                turn.conversation.id,
                MessageRole.ASSISTANT,
                result.text.strip(),
                provider=result.provider.value,
                model=result.model,
                prompt_version=f"{result.prompt_id}@{result.prompt_version}",
                input_tokens=result.usage.input_tokens,
                output_tokens=result.usage.output_tokens,
            )
            await session.commit()
            yield sse("reply", message_out(reply))

            if turn.feedback is not None:
                correction: Correction | None = None
                try:
                    checked = await asyncio.wait_for(turn.feedback, FEEDBACK_WAIT_S)
                    if isinstance(checked.output, Correction):
                        correction = checked.output
                except (AppError, TimeoutError) as exc:
                    log.info("tutor.feedback_unavailable", reason=type(exc).__name__)
                if correction is None:
                    yield sse("feedback_unavailable", {"message_id": str(turn.message.id)})
                else:
                    feedback = await TutorRepository(session, user_id).add_message(
                        turn.conversation.id,
                        MessageRole.ASSISTANT,
                        correction.corrected,
                        kind=MessageKind.CORRECTION,
                        payload=correction.model_dump(mode="json"),
                        reply_to_id=turn.message.id,
                        provider=checked.provider.value,
                        model=checked.model,
                        prompt_version=f"{checked.prompt_id}@{checked.prompt_version}",
                        input_tokens=checked.usage.input_tokens,
                        output_tokens=checked.usage.output_tokens,
                    )
                    await session.commit()
                    yield sse("feedback", message_out(feedback))
        yield sse("done", {})
    finally:
        # The learner may close the page mid-reply: stop the provider stream and the check.
        if turn.feedback is not None and not turn.feedback.done():
            turn.feedback.cancel()
            with contextlib.suppress(BaseException):
                await turn.feedback
        aclose = getattr(turn.rest, "aclose", None)
        if aclose is not None:
            with contextlib.suppress(Exception):
                await aclose()
