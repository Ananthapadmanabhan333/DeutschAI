"""The AI tutor's teaching logic, on top of the AI gateway (docs/TUTOR.md).

The gateway knows how to call models; this module decides what to ask, for whom, and what to
keep: the learner's level and explanation language from their profile, the scenario brief of
a role play, the scaffolding rule for graded questions, reviewed vocabulary beside AI word
explanations, and which messages are stored.
"""

import asyncio
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import AIGateway, CallContext, TaskResult
from deutschai.modules.ai.outputs import (
    Correction,
    ExerciseSet,
    GrammarExplanation,
    SentenceBuilding,
    Translation,
    WordExplanation,
)
from deutschai.modules.ai.types import Message
from deutschai.modules.billing.public import UsageMeter
from deutschai.modules.content.public import find_words
from deutschai.modules.identity.public import TeachingPreferences, teaching_preferences
from deutschai.modules.learning.public import graded_question_texts
from deutschai.modules.tutor.graph_rag import (
    synthesize_roleplay_reply,
    synthesize_tool_with_graph_rag,
)
from deutschai.modules.tutor.guard import touches_graded_question, words
from deutschai.modules.tutor.models import (
    AIConversation,
    AIMessage,
    ConversationMode,
    MessageKind,
    MessageRole,
)
from deutschai.modules.tutor.repository import TutorRepository
from deutschai.modules.tutor.scenarios import Scenario, scenarios
from deutschai.modules.tutor.schemas import MessageOut, VerifiedWord
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.types import ExplanationLanguage

LANGUAGE_NAMES = {
    ExplanationLanguage.EN: "English",
    ExplanationLanguage.HI: "Hindi",
    ExplanationLanguage.ML: "Malayalam",
    ExplanationLanguage.TA: "Tamil",
    ExplanationLanguage.TE: "Telugu",
}
# Graded attempts older than this are treated as abandoned by the scaffolding rule.
GRADED_WINDOW = timedelta(hours=6)
# Conversation turns loaded for context; the converse task keeps the newest that fit.
HISTORY_TURNS = 40
# Role-play messages shorter than this get no correction ("Ja.", "Danke!").
FEEDBACK_MIN_WORDS = 2


@dataclass(frozen=True)
class Tool:
    task: str
    kind: MessageKind
    variable: str  # the prompt variable that receives the learner's text


TOOLS: dict[str, Tool] = {
    "correct": Tool("tutor.correct", MessageKind.CORRECTION, "text"),
    "grammar": Tool("tutor.explain_grammar", MessageKind.GRAMMAR, "question"),
    "translate": Tool("tutor.translate", MessageKind.TRANSLATION, "text"),
    "word": Tool("tutor.explain_word", MessageKind.WORD, "word"),
    "sentence": Tool("tutor.build_sentence", MessageKind.SENTENCES, "idea"),
    "exercises": Tool("tutor.exercises", MessageKind.EXERCISES, "topic"),
}

KIND_FIELD = {
    MessageKind.CORRECTION: "correction",
    MessageKind.GRAMMAR: "grammar",
    MessageKind.TRANSLATION: "translation",
    MessageKind.WORD: "word",
    MessageKind.SENTENCES: "sentences",
    MessageKind.EXERCISES: "exercises",
}


def graded_question_refused() -> AppError:
    return conflict(
        "tutor_graded_question",
        "Finish your exercise first",
        "This looks like a question from an exercise you're answering now. Answer it yourself "
        "first; the tutor can explain it after you submit.",
    )


def message_out(message: AIMessage) -> MessageOut:
    fields: dict[str, Any] = {}
    if message.payload is not None:
        if message.role is MessageRole.USER:
            fields["options"] = message.payload
        elif message.kind in KIND_FIELD:
            fields[KIND_FIELD[message.kind]] = message.payload
    return MessageOut(
        id=message.id,
        conversation_id=message.conversation_id,
        role=message.role,
        kind=message.kind,
        content=message.content,
        created_at=message.created_at,
        reply_to_id=message.reply_to_id,
        # The scenario's opening line is written by DeutschAI, not generated.
        ai_generated=message.role is MessageRole.ASSISTANT and message.model is not None,
        model=message.model,
        prompt_version=message.prompt_version,
        **fields,
    )


def summary(output: BaseModel) -> str:
    """A plain-text version of a tool answer, stored as the message content."""
    match output:
        case Correction():
            return output.corrected
        case GrammarExplanation():
            return f"{output.topic}: {output.summary}"
        case Translation():
            return output.translation
        case WordExplanation() if not output.recognised:
            maybe = f" Did you mean {output.suggestion}?" if output.suggestion else ""
            return f"{output.lemma}: not a word the tutor recognises.{maybe}"
        case WordExplanation():
            return f"{output.lemma}: {'; '.join(output.meanings)}"
        case SentenceBuilding():
            return "\n".join(s.german for s in output.sentences)
        case ExerciseSet():
            return f"{output.topic} ({len(output.items)} exercises)"
    raise TypeError(f"no summary for {type(output).__name__}")


def _title(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= 60 else text[:59].rstrip() + "…"


def _prompt_version(result: TaskResult) -> str:
    return f"{result.prompt_id}@{result.prompt_version}"


@dataclass
class Turn:
    """A role-play turn that has started: the learner's message is saved and the first part
    of the tutor's reply has arrived."""

    conversation: AIConversation
    message: AIMessage
    first: str | TaskResult
    rest: AsyncIterator[str | TaskResult]
    feedback: "asyncio.Task[TaskResult] | None"


class TutorService:
    def __init__(
        self,
        session: AsyncSession,
        gateway: AIGateway,
        user_id: uuid.UUID,
        request_id: str | None = None,
        now: datetime | None = None,
        meter: UsageMeter | None = None,
    ) -> None:
        self.session = session
        self.gateway = gateway
        self.user_id = user_id
        self.request_id = request_id
        # Plan allowances (docs/BILLING.md): each tool answer and role-play turn is a message.
        self.meter = meter
        self.repo = TutorRepository(session, user_id)
        self._now = now
        self._preferences: TeachingPreferences | None = None

    # --- context ---------------------------------------------------------------------------

    async def preferences(self) -> TeachingPreferences:
        if self._preferences is None:
            self._preferences = await teaching_preferences(self.session, self.user_id)
        return self._preferences

    async def _teaching_variables(self) -> dict[str, str]:
        prefs = await self.preferences()
        return {
            "level": prefs.level.value,
            "language": LANGUAGE_NAMES[prefs.explanation_language],
        }

    def _ctx(self, feature: str) -> CallContext:
        return CallContext(feature=feature, user_id=self.user_id, request_id=self.request_id)

    async def check_scaffolding(self, text: str) -> None:
        now = self._now or datetime.now(UTC)
        questions = await graded_question_texts(
            self.session, self.user_id, started_since=now - GRADED_WINDOW
        )
        if touches_graded_question(text, questions):
            raise graded_question_refused()

    async def _conversation(self, conversation_id: uuid.UUID, mode: ConversationMode) -> Any:
        conversation = await self.repo.get_conversation(conversation_id)
        if conversation is None:
            raise not_found("Conversation")
        if conversation.mode is not mode:
            raise conflict(
                "tutor_wrong_mode",
                "This conversation is of a different kind",
                "Tools are used in 'Ask the tutor' conversations; role plays take messages.",
            )
        return conversation

    # --- conversations ---------------------------------------------------------------------

    async def create_conversation(
        self, mode: ConversationMode, scenario_code: str | None
    ) -> AIConversation:
        if mode is ConversationMode.QA:
            conversation = await self.repo.create_conversation(mode)
        else:
            scenario = scenarios().get(scenario_code or "")
            if scenario is None:
                raise AppError(
                    status=422,
                    code="tutor_unknown_scenario",
                    title="There is no such conversation scenario",
                )
            conversation = await self.repo.create_conversation(
                mode, title=scenario.title, scenario_code=scenario.code
            )
            # The opening line is written by DeutschAI: no AI call, no model.
            await self.repo.add_message(conversation.id, MessageRole.ASSISTANT, scenario.opening)
        await self.session.commit()
        return conversation

    # --- tools -----------------------------------------------------------------------------

    async def run_tool(
        self,
        name: str,
        text: str,
        conversation_id: uuid.UUID | None,
        *,
        options: dict[str, str] | None = None,
        extra_variables: dict[str, str] | None = None,
    ) -> tuple[AIConversation, AIMessage, AIMessage]:
        tool = TOOLS[name]
        conversation = (
            await self._conversation(conversation_id, ConversationMode.QA)
            if conversation_id
            else None
        )
        await self.check_scaffolding(text)
        if self.meter:
            await self.meter.check("tutor_message")
        variables = {
            **await self._teaching_variables(),
            tool.variable: text,
            **(extra_variables or {}),
        }
        # The AI call comes first: if it fails, nothing is stored.
        # When no external LLM key is configured, the German Knowledge GraphRAG engine answers
        # directly using our verified A1-C1 curriculum, grammar ontology, and dictionary.
        try:
            result = await self.gateway.run(tool.task, variables, self._ctx(f"tutor.{name}"))
        except AppError as exc:
            if exc.code != "ai_not_configured":
                raise
            result = await synthesize_tool_with_graph_rag(
                self.session,
                name,
                text,
                level=variables["level"],
                extra=extra_variables,
            )
        if result.output is None:  # every tool task has an output model (tasks.yaml)
            raise TypeError(f"{tool.task} returned no structured output")
        payload = result.output.model_dump(mode="json")
        if tool.kind is MessageKind.WORD:
            payload["verified"] = await self._verified_words(text, result.output)
        if conversation is None:
            conversation = await self.repo.create_conversation(
                ConversationMode.QA, title=_title(text)
            )
        request = await self.repo.add_message(
            conversation.id, MessageRole.USER, text, kind=tool.kind, payload=options
        )
        answer = await self.repo.add_message(
            conversation.id,
            MessageRole.ASSISTANT,
            summary(result.output),
            kind=tool.kind,
            payload=payload,
            reply_to_id=request.id,
            provider=result.provider.value,
            model=result.model,
            prompt_version=_prompt_version(result),
            input_tokens=result.usage.input_tokens,
            output_tokens=result.usage.output_tokens,
        )
        if self.meter:
            await self.meter.record("tutor_message")
        await self.session.commit()
        return conversation, request, answer

    async def _verified_words(self, text: str, output: BaseModel) -> list[dict[str, Any]]:
        lemma = text
        if isinstance(output, WordExplanation):
            lemma = output.lemma if output.recognised else (output.suggestion or text)
        found = await find_words(self.session, lemma) or await find_words(self.session, text)
        return [VerifiedWord.model_validate(w).model_dump(mode="json") for w in found]

    # --- role play -------------------------------------------------------------------------

    def _scenario(self, conversation: AIConversation) -> Scenario:
        scenario = scenarios().get(conversation.scenario_code or "")
        if scenario is None:
            raise conflict(
                "tutor_scenario_retired",
                "This scenario is no longer available",
                "Start a new conversation.",
            )
        return scenario

    async def start_turn(self, conversation_id: uuid.UUID, text: str) -> Turn:
        conversation = await self._conversation(conversation_id, ConversationMode.ROLE_PLAY)
        scenario = self._scenario(conversation)
        await self.check_scaffolding(text)
        if self.meter:
            await self.meter.check("tutor_message")
        history = [
            Message("user" if m.role is MessageRole.USER else "assistant", m.content)
            for m in await self.repo.recent_text_messages(conversation.id, HISTORY_TURNS)
            if m.role in (MessageRole.USER, MessageRole.ASSISTANT)
        ]
        teaching = await self._teaching_variables()
        variables = {
            "level": teaching["level"],
            "scenario": scenario.summary.strip(),
            "tutor_role": scenario.tutor_role,
            "learner_role": scenario.learner_role,
            "goals": "; ".join(scenario.goals),
            "opening": scenario.opening,
            "message": text,
        }
        stream = self.gateway.stream(
            "tutor.converse", variables, self._ctx("tutor.conversation"), history=history
        )
        used_graph_rag = False
        # Limits, configuration and the provider's first answer are checked before anything
        # is stored, so a refused or failed turn leaves no trace in the conversation.
        try:
            first = await anext(stream)
        except StopAsyncIteration:  # pragma: no cover - the gateway always yields a result
            raise AppError(status=503, code="ai_unavailable", title="No answer") from None
        except AppError as exc:
            if exc.code != "ai_not_configured":
                raise
            used_graph_rag = True
            reply_text, final_res = await synthesize_roleplay_reply(
                self.session, scenario, text, teaching["level"]
            )

            async def _local_stream() -> AsyncIterator[str | TaskResult]:
                yield final_res

            first = reply_text
            stream = _local_stream()
        message = await self.repo.add_message(conversation.id, MessageRole.USER, text)
        if self.meter:
            await self.meter.record("tutor_message")
        await self.session.commit()
        feedback = None
        if len(words(text)) >= FEEDBACK_MIN_WORDS:
            if used_graph_rag:
                feedback = asyncio.create_task(
                    synthesize_tool_with_graph_rag(
                        self.session, "correct", text, level=teaching["level"]
                    )
                )
            else:
                feedback = asyncio.create_task(
                    self.gateway.run(
                        "tutor.correct",
                        {**teaching, "text": text},
                        self._ctx("tutor.conversation_feedback"),
                    )
                )
        return Turn(conversation, message, first, stream, feedback)
