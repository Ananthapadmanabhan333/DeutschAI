"""Staff operations on content: reference checks, the review workflow and the answer firewall.

Rules:
- Anything can be created as a draft and edited; only drafts can be deleted.
- An editor submits a draft for review; a reviewer (content:publish) publishes it, which
  records who reviewed it and an optional note; published content can be archived.
- Lessons need at least one content block and exercises at least one question before they
  can be submitted or published.
- Questions are frozen once their exercise leaves draft, because attempts are scored
  against them.
"""

import uuid
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel

from deutschai.modules.content.audio import asset_out, publish_blockers
from deutschai.modules.content.exam_blueprints import blueprints
from deutschai.modules.content.exam_papers import PaperBody, paper_blockers
from deutschai.modules.content.models import (
    AudioAsset,
    AudioPurpose,
    BlockKind,
    Course,
    CourseModule,
    ExamPaper,
    Exercise,
    GrammarTopic,
    Lesson,
    LessonContent,
    PartOfSpeech,
    Question,
    QuestionType,
    VocabularyItem,
)
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.schemas import (
    AudioBlock,
    ExamPaperOut,
    ExerciseBlock,
    GrammarNoteBlock,
    LessonOut,
    QuestionOut,
    VocabularyListBlock,
    block_to_columns,
    columns_to_spec,
    spec_to_columns,
)
from deutschai.platform.errors import AppError, conflict
from deutschai.platform.models import Base
from deutschai.platform.types import PublicationStatus


def invalid_reference(what: str) -> AppError:
    return AppError(status=422, code="invalid_reference", title=f"{what} does not exist")


class ContentAdminService:
    def __init__(self, repo: ContentRepository, actor_id: uuid.UUID | None) -> None:
        """``actor_id`` is the staff member acting; None for the curriculum import."""
        self.repo = repo
        self.actor_id = actor_id

    # --- reference checks ---------------------------------------------------------------

    async def _require(self, model: type[Base], item_id: uuid.UUID | None, what: str) -> None:
        if item_id is not None and not await self.repo.exists(model, item_id):
            raise invalid_reference(what)

    async def _check_block(self, block: BaseModel) -> None:
        if isinstance(block, GrammarNoteBlock):
            await self._require(GrammarTopic, block.grammar_topic_id, "Grammar topic")
        elif isinstance(block, ExerciseBlock):
            await self._require(Exercise, block.exercise_id, "Exercise")
        elif isinstance(block, VocabularyListBlock) and await self.repo.missing_ids(
            VocabularyItem, block.vocabulary_item_ids
        ):
            raise invalid_reference("One or more vocabulary items")
        elif isinstance(block, AudioBlock):
            await self._require_lesson_audio(block.audio_asset_id)

    async def _require_lesson_audio(self, asset_id: uuid.UUID) -> None:
        asset = await self.repo.get(AudioAsset, asset_id)
        if asset is None:
            raise invalid_reference("Recording")
        if asset.purpose is not AudioPurpose.LESSON:
            raise AppError(
                status=422,
                code="exam_audio_in_lesson",
                title="Exam recordings can't be used in lessons",
                detail="Lesson audio is recorded by people (PRD CRS-NFR-02); exam recordings "
                "may use computer-generated voices.",
            )

    async def _question_audio(self, data: dict[str, Any], keep: dict[str, Any] | None) -> None:
        """Moves the question's audio clip into its payload and reference column. ``keep`` is
        the clip already stored, kept when an update changes the spec but not the audio."""
        clip = data.pop("audio", None) if "audio" in data else keep
        if clip is not None:
            await self._require_lesson_audio(uuid.UUID(str(clip["asset_id"])))
            clip = {k: (str(v) if k == "asset_id" else v) for k, v in clip.items()}
        if "payload" in data:
            data["payload"] = {**data["payload"], **({"audio": clip} if clip else {})}
        data["audio_asset_id"] = uuid.UUID(str(clip["asset_id"])) if clip else None

    async def _require_draft_exercise(self, exercise_id: uuid.UUID) -> None:
        exercise = await self.repo.get(Exercise, exercise_id)
        if exercise is None:
            raise invalid_reference("Exercise")
        if exercise.status is not PublicationStatus.DRAFT:
            raise conflict(
                "exercise_not_draft",
                "Questions can only change while their exercise is a draft",
                "Attempts are scored against published questions.",
            )

    @staticmethod
    def _require_draft(instance: Base) -> None:
        status = getattr(instance, "status", None)
        if status is not None and status is not PublicationStatus.DRAFT:
            raise conflict(
                "not_draft",
                "Only drafts can be changed",
                "Published content was approved by a reviewer as it is; archive it and publish "
                "a corrected copy instead.",
            )

    async def _require_draft_lesson(self, lesson_id: uuid.UUID) -> None:
        lesson = await self.repo.get(Lesson, lesson_id)
        if lesson is None:
            raise invalid_reference("Lesson")
        self._require_draft(lesson)

    # --- create / update ----------------------------------------------------------------

    async def create(self, model: type[Base], payload: BaseModel) -> Base:
        data = payload.model_dump()
        if model is ExamPaper:
            data["body"] = payload.body.model_dump(mode="json")  # type: ignore[attr-defined]
            data["created_by"] = self.actor_id
        if model is CourseModule:
            await self._require(Course, data["course_id"], "Course")
        elif model is Lesson:
            topic_ids = data.pop("grammar_topic_ids")
            await self._require(CourseModule, data["module_id"], "Module")
            if await self.repo.missing_ids(GrammarTopic, topic_ids):
                raise invalid_reference("One or more grammar topics")
        elif model is LessonContent:
            await self._require_draft_lesson(data["lesson_id"])
            block = payload.block  # type: ignore[attr-defined]
            await self._check_block(block)
            data = {"lesson_id": data["lesson_id"], "position": data["position"]}
            data.update(block_to_columns(block))
        elif model is Exercise:
            await self._require(Lesson, data["lesson_id"], "Lesson")
            await self._require(GrammarTopic, data["grammar_topic_id"], "Grammar topic")
        elif model is Question:
            await self._require_draft_exercise(data["exercise_id"])
            await self._require(GrammarTopic, data["grammar_topic_id"], "Grammar topic")
            await self._require(VocabularyItem, data["vocabulary_item_id"], "Vocabulary item")
            data.pop("spec")
            data.update(spec_to_columns(payload.spec))  # type: ignore[attr-defined]
            data["explanation"] = data.get("explanation") or {}
            await self._question_audio(data, None)
        if hasattr(model, "created_by"):
            data["created_by"] = self.actor_id
        instance = await self.repo.add(model(**data))
        if model is Lesson:
            await self.repo.set_lesson_topics(instance.id, topic_ids)  # type: ignore[attr-defined]
        return instance

    async def update(self, instance: Base, payload: BaseModel) -> Base:
        data = payload.model_dump(exclude_unset=True)
        self._require_draft(instance)
        if isinstance(instance, LessonContent):
            await self._require_draft_lesson(instance.lesson_id)
        if isinstance(instance, Question):
            await self._require_draft_exercise(instance.exercise_id)
            await self._require(GrammarTopic, data.get("grammar_topic_id"), "Grammar topic")
            await self._require(VocabularyItem, data.get("vocabulary_item_id"), "Vocabulary item")
            stored = instance.payload.get("audio")
            if "spec" in data:
                data.pop("spec")
                data.update(spec_to_columns(payload.spec))  # type: ignore[attr-defined]
            if "explanation" in data:
                data["explanation"] = data["explanation"] or {}
            if "audio" in data or "payload" in data:
                if "audio" in data and "payload" not in data:
                    data["payload"] = {k: v for k, v in instance.payload.items() if k != "audio"}
                await self._question_audio(data, stored)
            qtype = data.get("type", instance.type)
            if (
                qtype is QuestionType.DICTATION
                and data.get("audio_asset_id", instance.audio_asset_id) is None
            ):
                raise AppError(
                    status=400, code="validation_failed", title="A dictation question needs audio"
                )
        elif isinstance(instance, ExamPaper) and data.get("body") is not None:
            data["body"] = payload.body.model_dump(mode="json")  # type: ignore[attr-defined]
        elif isinstance(instance, LessonContent) and "block" in data:
            block = payload.block  # type: ignore[attr-defined]
            await self._check_block(block)
            data.pop("block")
            data.update(block_to_columns(block))
        elif isinstance(instance, Lesson) and "grammar_topic_ids" in data:
            topic_ids = data.pop("grammar_topic_ids") or []
            if await self.repo.missing_ids(GrammarTopic, topic_ids):
                raise invalid_reference("One or more grammar topics")
            await self.repo.set_lesson_topics(instance.id, topic_ids)
        elif isinstance(instance, Exercise):
            await self._require(GrammarTopic, data.get("grammar_topic_id"), "Grammar topic")
            if "position" in data and instance.lesson_id is None:
                raise AppError(
                    status=400,
                    code="validation_failed",
                    title="Only exercises inside a lesson have a position",
                )
        elif isinstance(instance, VocabularyItem):
            pos = data.get("part_of_speech", instance.part_of_speech)
            article = data.get("article", instance.article)
            if article is not None and pos is not PartOfSpeech.NOUN:
                raise AppError(
                    status=400, code="validation_failed", title="Only nouns have an article"
                )
        return await self.repo.update(instance, data)

    # --- lifecycle ----------------------------------------------------------------------

    async def _require_complete(self, instance: Base, action: str) -> None:
        item_id: uuid.UUID = instance.id  # type: ignore[attr-defined]
        if isinstance(instance, Lesson) and not await self.repo.count_children(
            LessonContent, "lesson_id", item_id
        ):
            raise conflict("lesson_empty", f"Add at least one content block before {action}")
        if isinstance(instance, Exercise) and not await self.repo.count_children(
            Question, "exercise_id", item_id
        ):
            raise conflict("exercise_empty", f"Add at least one question before {action}")
        if isinstance(instance, AudioAsset) and (blockers := publish_blockers(instance)):
            raise conflict("audio_not_ready", f"This recording isn't ready for {action}",
                           " ".join(blockers))  # fmt: skip
        if isinstance(instance, ExamPaper) and (blockers := await self.paper_blockers(instance)):
            raise conflict("exam_paper_not_ready", f"This paper isn't ready for {action}",
                           " ".join(blockers[:5]))  # fmt: skip
        if action == "publishing":
            await self._require_published_audio(instance)

    async def _require_published_audio(self, instance: Base) -> None:
        """A lesson or exercise can only be published once the recordings it plays are."""
        ids: list[uuid.UUID] = []
        if isinstance(instance, Lesson):
            ids = [
                uuid.UUID(str(b.body["audio_asset_id"]))
                for b in await self.repo.lesson_contents(instance.id)
                if b.kind is BlockKind.AUDIO
            ]
        elif isinstance(instance, Exercise):
            ids = [
                q.audio_asset_id
                for q in await self.repo.questions(instance.id)
                if q.audio_asset_id is not None
            ]
        for asset_id in ids:
            asset = await self.repo.get(AudioAsset, asset_id)
            if asset is None or asset.status is not PublicationStatus.PUBLISHED:
                raise conflict(
                    "audio_not_published",
                    "Publish its recordings first",
                    f"The recording \u201c{asset.title if asset else asset_id}\u201d is not "
                    "published. A script waits for its recording.",
                )

    async def submit_for_review(self, instance: Base) -> Base:
        """An editor marks a draft as ready for a reviewer."""
        if getattr(instance, "status", None) is not PublicationStatus.DRAFT:
            raise conflict("invalid_status_transition", "Only drafts can be submitted for review")
        await self._require_complete(instance, "submitting it for review")
        return await self.repo.update(instance, {"submitted_at": datetime.now(UTC)})

    async def publish(
        self, instance: Base, note: str | None = None, *, reviewed: bool = True
    ) -> Base:
        """A reviewer approves and publishes a draft. ``reviewed=False`` is only used by the
        local-development content import, which records why in ``note``."""
        if getattr(instance, "status", None) is not PublicationStatus.DRAFT:
            raise conflict("invalid_status_transition", "Only drafts can be published")
        await self._require_complete(instance, "publishing")
        if reviewed and getattr(instance, "submitted_at", None) is None:
            raise conflict(
                "not_submitted",
                "Submit this draft for review before publishing it",
                "An editor submits a draft; a reviewer then checks and publishes it.",
            )
        now = datetime.now(UTC)
        return await self.repo.update(
            instance,
            {
                "status": PublicationStatus.PUBLISHED,
                "published_at": now,
                "submitted_at": getattr(instance, "submitted_at", None) or now,
                "reviewed_by": self.actor_id if reviewed else None,
                "review_note": note,
            },
        )

    async def archive(self, instance: Base) -> Base:
        if getattr(instance, "status", None) is not PublicationStatus.PUBLISHED:
            raise conflict("invalid_status_transition", "Only published content can be archived")
        return await self.repo.update(instance, {"status": PublicationStatus.ARCHIVED})

    async def delete(self, instance: Base) -> None:
        status = getattr(instance, "status", None)
        if isinstance(instance, Question):
            await self._require_draft_exercise(instance.exercise_id)
        elif isinstance(instance, LessonContent):
            await self._require_draft_lesson(instance.lesson_id)
        elif status is not None and status is not PublicationStatus.DRAFT:
            raise conflict("only_drafts_deletable", "Only drafts can be deleted; archive instead")
        await self.repo.remove(instance)

    async def paper_blockers(self, paper: ExamPaper) -> list[str]:
        body = PaperBody.model_validate(paper.body)
        ids = body.audio_ids()
        assets = {a.id: a for a in await self.repo.get_many(AudioAsset, ids)} if ids else {}
        return paper_blockers(paper.blueprint, paper.cefr_level.value, body, assets)

    # --- output ---------------------------------------------------------------------------

    async def to_out(self, out_schema: type[BaseModel], instance: Base) -> BaseModel:
        if isinstance(instance, Lesson):
            topic_ids = await self.repo.lesson_topic_ids(instance.id)
            return LessonOut.model_validate({**_columns(instance), "grammar_topic_ids": topic_ids})
        if isinstance(instance, Question):
            spec = columns_to_spec(instance.type, instance.payload, instance.answer)
            return QuestionOut.model_validate(
                {**_columns(instance), "spec": spec, "audio": instance.payload.get("audio")}
            )
        if isinstance(instance, AudioAsset):
            return asset_out(instance)
        if isinstance(instance, ExamPaper):
            blueprint = blueprints().get(instance.blueprint)
            return ExamPaperOut.model_validate(
                {
                    **_columns(instance),
                    "blueprint_name": blueprint.short_name if blueprint else None,
                    "publish_blockers": await self.paper_blockers(instance),
                }
            )
        return out_schema.model_validate(instance)


def _columns(instance: Base) -> dict[str, Any]:
    return {c.key: getattr(instance, c.key) for c in instance.__mapper__.column_attrs}
