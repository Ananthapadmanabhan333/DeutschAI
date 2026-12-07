"""Imports the curriculum in backend/content (see its README) into the database.

    uv run --env-file .env python -m deutschai.content_import [--level a1] [--check]
                                                            [--publish-unreviewed]

Every item goes through ContentAdminService, so it is validated exactly like content entered
in the admin app. New items are submitted for review. Existing items (same slug, word or
position) are skipped. ``--publish-unreviewed`` is for local development only.
"""

import argparse
import asyncio
import string
import sys
import uuid
from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

import deutschai.modules.registry  # noqa: F401  (loads every model, for cross-schema keys)
from deutschai.exam_content import (
    EXAM_AUDIO_NOTE,
    PaperError,
    body_with_assets,
    paper_files,
    read_paper,
)
from deutschai.modules.content import schemas as s
from deutschai.modules.content.audio import store_audio
from deutschai.modules.content.models import (
    AudioAsset,
    AudioLicence,
    AudioPurpose,
    Course,
    CourseModule,
    ExamPaper,
    Exercise,
    ExerciseKind,
    GrammarTopic,
    Lesson,
    LessonContent,
    Question,
    VocabularyItem,
)
from deutschai.modules.content.repository import ContentRepository
from deutschai.modules.content.service import ContentAdminService
from deutschai.platform.config import Environment, Settings, get_settings
from deutschai.platform.db import engine_options
from deutschai.platform.errors import AppError
from deutschai.platform.models import Base
from deutschai.platform.storage import MemoryObjectStore, ObjectStore, build_object_store

CONTENT_DIR = Path(__file__).resolve().parents[2] / "content"
# Downloaded recordings (gitignored); see listening-*.yaml.
AUDIO_CACHE = Path(__file__).resolve().parents[2] / ".cache" / "speech"
WAITING_NOTE = (
    "Waiting for its recording: lesson audio is recorded by people (PRD CRS-NFR-02). Upload "
    "it in the admin app, then submit for review."
)
# Publishing these waits until a script gets its recording.
WAITING_CODES = {"audio_not_ready", "audio_not_published", "exam_paper_not_ready"}
REVIEW_NOTE = "Imported from backend/content. Awaiting review by a qualified German teacher."
UNREVIEWED_NOTE = (
    "Published for local development without review by a qualified German teacher "
    "(content_import --publish-unreviewed)."
)
NONE = "-"


class ContentError(Exception):
    """A problem in a content file, with where it is."""


@dataclass
class Report:
    created: Counter[str] = field(default_factory=Counter)
    skipped: Counter[str] = field(default_factory=Counter)
    published: Counter[str] = field(default_factory=Counter)
    waiting: Counter[str] = field(default_factory=Counter)

    def lines(self) -> Iterable[str]:
        for kind in sorted(set(self.created) | set(self.skipped)):
            yield (
                f"{kind:<16} created {self.created[kind]:>4}"
                f"   already there {self.skipped[kind]:>4}"
                f"   published {self.published[kind]:>4}"
                + (
                    f"   waiting for a recording {self.waiting[kind]:>3}"
                    if self.waiting[kind]
                    else ""
                )
            )


# --- parsing helpers ---------------------------------------------------------------------------


def en(text: str | None) -> Any:
    """English text as a translations dict (other languages are added after review)."""
    return {"en": text.strip()} if text and text.strip() else None


def read_yaml(path: Path) -> Any:
    try:
        return yaml.safe_load(path.read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise ContentError(f"{path.name}: not valid YAML: {exc}") from exc


def parse_word(line: str, level: str, where: str) -> s.VocabularyCreate:
    parts = [p.strip() for p in line.split(" | ")]
    if len(parts) != 7:
        raise ContentError(
            f"{where}: expected 7 fields separated by ' | ', got {len(parts)}: {line!r}"
        )
    lemma, article, plural, pos, meaning, example, example_en = parts
    try:
        return s.VocabularyCreate(
            lemma=lemma,
            article=None if article == NONE else article,  # type: ignore[arg-type]
            plural=None if plural == NONE else plural,
            part_of_speech=pos,  # type: ignore[arg-type]
            cefr_level=level,  # type: ignore[arg-type]
            translations={"en": meaning},  # type: ignore[dict-item]
            example_de=None if example == NONE else example,
            example_translations={} if example_en == NONE else {"en": example_en},  # type: ignore[dict-item]
        )
    except ValidationError as exc:
        raise ContentError(f"{where} {lemma!r}: {exc}") from exc


class Words:
    """Resolves the words lessons refer to: 'Haus', or 'laufen (verb)' when ambiguous."""

    def __init__(self) -> None:
        self.by_key: dict[str, list[tuple[s.VocabularyCreate, uuid.UUID]]] = {}

    def add(self, word: s.VocabularyCreate, item_id: uuid.UUID) -> None:
        entries = self.by_key.setdefault(word.lemma, [])
        if all(existing_id != item_id for _, existing_id in entries):
            entries.append((word, item_id))

    def resolve(self, ref: object, where: str) -> tuple[s.VocabularyCreate, uuid.UUID]:
        # YAML reads bare null, yes, no or numbers as non-strings; words are always text.
        ref = ("null" if ref is None else str(ref)).strip()
        lemma, _, pos = ref.partition(" (")
        candidates = self.by_key.get(lemma, [])
        if pos:
            candidates = [c for c in candidates if c[0].part_of_speech.value == pos.rstrip(")")]
        if len(candidates) != 1:
            problem = (
                "is not in the vocabulary"
                if not candidates
                else "is ambiguous; add the part of speech"
            )
            raise ContentError(f"{where}: word {ref!r} {problem}")
        return candidates[0]


def option_ids(count: int) -> list[str]:
    return list(string.ascii_lowercase[:count])


def parse_question(raw: dict[str, Any], words: Words, where: str) -> dict[str, Any]:
    """A compact question (see README) as QuestionCreate fields, minus exercise and position."""
    common: dict[str, Any] = {
        "points": raw.get("points", 1),
        "explanation": en(raw.get("explain")),
        "error_category": raw.get("category"),
    }
    if "choice" in raw or "multi" in raw:
        options = [str(o) for o in raw["options"]]
        ids = option_ids(len(options))
        by_text = dict(zip(options, ids, strict=True))
        if "choice" in raw:
            answer = str(raw["answer"])
            if answer not in by_text:
                raise ContentError(f"{where}: answer {answer!r} is not one of the options")
            spec = {
                "type": "single_choice",
                "options": [{"id": i, "text": t} for i, t in zip(ids, options, strict=True)],
                "correct_option_id": by_text[answer],
            }
            prompt = raw["choice"]
        else:
            answers = [str(a) for a in raw["answers"]]
            missing = [a for a in answers if a not in by_text]
            if missing:
                raise ContentError(f"{where}: answers {missing} are not among the options")
            spec = {
                "type": "multiple_choice",
                "options": [{"id": i, "text": t} for i, t in zip(ids, options, strict=True)],
                "correct_option_ids": [by_text[a] for a in answers],
            }
            prompt = raw["multi"]
    elif "gap" in raw:
        accepted = [a if isinstance(a, list) else [a] for a in raw["answers"]]
        spec = {
            "type": "gap_fill",
            "text": raw["text"],
            "accepted": [[str(v) for v in a] for a in accepted],
        }
        prompt = raw["gap"]
    elif "dictation" in raw:
        spec = {"type": "dictation", "accepted": [str(a) for a in raw["answers"]]}
        prompt = raw["dictation"]
    elif "order" in raw:
        correct = raw["words"].split()
        orders = [correct, *[o.split() for o in raw.get("also", [])]]
        spec = {"type": "word_order", "tokens": correct, "accepted_orders": orders}
        prompt = raw["order"]
    elif "article" in raw:
        word, word_id = words.resolve(raw["article"], where)
        if word.article is None:
            raise ContentError(f"{where}: {word.lemma!r} has no article")
        spec = {
            "type": "single_choice",
            "options": [{"id": a, "text": a} for a in ("der", "die", "das")],
            "correct_option_id": word.article.value,
        }
        prompt = f"___ {word.lemma}"
        common["error_category"] = common["error_category"] or "gender"
        common["vocabulary_item_id"] = word_id
        common["explanation"] = common["explanation"] or en(
            f"{word.article.value} {word.lemma}"
            + (f", plural: die {word.plural}" if word.plural else "")
            + f" ({next(iter(word.translations.values()))})"
        )
    else:
        raise ContentError(
            f"{where}: unknown question type; use choice, multi, gap, order, article or dictation"
        )
    return {"prompt": prompt, "spec": spec, **common}


# --- import --------------------------------------------------------------------------------


class Importer:
    def __init__(
        self,
        session: AsyncSession,
        store: ObjectStore | None = None,
        audio_cache: Path = AUDIO_CACHE,
    ) -> None:
        self.session = session
        self.store = store or MemoryObjectStore()
        self.audio_cache = audio_cache
        self.audio: dict[str, uuid.UUID] = {}
        self.repo = ContentRepository(session)
        self.service = ContentAdminService(self.repo, None)
        self.report = Report()
        self.words = Words()
        self.topics: dict[str, uuid.UUID] = {}
        # Publishable items created now, in dependency order, with the kind used in the report.
        self.new_items: list[tuple[str, Base]] = []

    async def _find[M: Base](self, model: type[M], **where: Any) -> M | None:
        stmt = select(model)
        for name, value in where.items():
            column = getattr(model, name)
            stmt = stmt.where(column.is_(None) if value is None else column == value)
        return await self.session.scalar(stmt)

    async def _create(self, kind: str, model: type[Base], payload: Any) -> Base:
        instance = await self.service.create(model, payload)
        self.report.created[kind] += 1
        if hasattr(instance, "status"):
            self.new_items.append((kind, instance))
        return instance

    async def vocabulary(self, path: Path) -> None:
        data = read_yaml(path)
        level = data["level"]
        for index, line in enumerate(data["words"], 1):
            word = parse_word(line, level, f"{path.name} word {index}")
            existing = await self._find(
                VocabularyItem,
                lemma=word.lemma,
                part_of_speech=word.part_of_speech,
                article=word.article,
            )
            if existing:
                self.report.skipped["vocabulary"] += 1
                self.words.add(word, existing.id)
                continue
            created = await self._create("vocabulary", VocabularyItem, word)
            self.words.add(word, created.id)  # type: ignore[attr-defined]

    async def _questions(
        self, exercise_id: uuid.UUID, questions: list[dict[str, Any]], where: str
    ) -> None:
        for position, raw in enumerate(questions, 1):
            fields = parse_question(raw, self.words, f"{where} question {position}")
            if "audio" in raw:
                fields["audio"] = s.AudioClip(
                    asset_id=self._audio(raw["audio"], f"{where} question {position}")
                )
            try:
                payload = s.QuestionCreate(exercise_id=exercise_id, position=position, **fields)
            except ValidationError as exc:
                raise ContentError(f"{where} question {position}: {exc}") from exc
            await self._create("question", Question, payload)

    async def grammar(self, path: Path) -> None:
        data = read_yaml(path)
        for raw in data["topics"]:
            where = f"{path.name} topic {raw.get('slug')}"
            existing = await self._find(GrammarTopic, slug=raw["slug"])
            if existing:
                self.report.skipped["grammar topic"] += 1
                self.topics[raw["slug"]] = existing.id
                continue
            try:
                payload = s.GrammarTopicCreate(
                    slug=raw["slug"],
                    title=raw["title"],
                    cefr_level=raw["level"],
                    summary=en(raw["summary"]),
                    explanation=en(raw["explanation"]),
                    examples=[
                        s.GrammarExample(
                            german=e["de"],
                            translations=en(e["en"]),
                            note=en(e.get("note")),
                        )
                        for e in raw.get("examples", [])
                    ],
                )
            except ValidationError as exc:
                raise ContentError(f"{where}: {exc}") from exc
            topic = await self._create("grammar topic", GrammarTopic, payload)
            self.topics[raw["slug"]] = topic.id  # type: ignore[attr-defined]
            practice = raw.get("practice")
            if practice:
                exercise = await self._create(
                    "exercise",
                    Exercise,
                    s.ExerciseCreate(
                        grammar_topic_id=topic.id,  # type: ignore[attr-defined]
                        title=practice["title"],
                        kind=ExerciseKind.DRILL,
                        skill="grammar",  # type: ignore[arg-type]
                        cefr_level=raw["level"],
                        instructions=en(
                            practice.get("instructions", "Choose or write the right answer.")
                        ),
                        pass_mark_percent=practice.get("pass_mark", 70),
                    ),
                )
                await self._questions(exercise.id, practice["questions"], f"{where} practice")  # type: ignore[attr-defined]

    def _topic(self, slug: str, where: str) -> uuid.UUID:
        if slug not in self.topics:
            raise ContentError(f"{where}: grammar topic {slug!r} is not defined in a grammar file")
        return self.topics[slug]

    def _block(self, raw: dict[str, Any], where: str) -> Any:
        if "text" in raw:
            return s.TextBlock(text=en(raw["text"]))
        if "example" in raw:
            e = raw["example"]
            return s.ExampleBlock(german=e["de"], translations=en(e["en"]), note=en(e.get("note")))
        if "words" in raw:
            ids = [self.words.resolve(w, where)[1] for w in raw["words"]]
            return s.VocabularyListBlock(vocabulary_item_ids=list(dict.fromkeys(ids)))
        if "grammar" in raw:
            return s.GrammarNoteBlock(grammar_topic_id=self._topic(raw["grammar"], where))
        if "audio" in raw:
            return s.AudioBlock(audio_asset_id=self._audio(raw["audio"], where))
        raise ContentError(f"{where}: unknown block; use text, example, words, grammar or audio")

    def _audio(self, key: str, where: str) -> uuid.UUID:
        if key not in self.audio:
            raise ContentError(f"{where}: recording {key!r} is not defined in a listening file")
        return self.audio[key]

    def _audio_file(self, raw: dict[str, Any], where: str) -> bytes:
        """The recording from the local cache, downloaded from its source the first time."""
        path: Path = self.audio_cache / str(raw["file"])
        if not path.exists():
            import urllib.request

            source = str(raw["source"])
            if not source.startswith("https://tatoeba.org/audio/download/"):
                raise ContentError(f"{where}: {path} is missing; put the file there")
            path.parent.mkdir(parents=True, exist_ok=True)
            request = urllib.request.Request(  # noqa: S310 (a fixed https host, checked above)
                source, headers={"User-Agent": "content-import/1.0"}
            )
            with urllib.request.urlopen(request, timeout=30) as response:  # noqa: S310
                path.write_bytes(bytes(response.read()))
        return path.read_bytes()

    async def listening(self, path: Path) -> None:
        """Recordings, scripts waiting for a recording, and the listening course."""
        data = read_yaml(path)
        level = data["level"]
        for raw in data.get("recordings", []):
            where = f"{path.name} recording {raw.get('key')}"
            existing = await self._find(AudioAsset, source_url=raw["source"])
            if existing:
                self.report.skipped["recording"] += 1
                self.audio[raw["key"]] = existing.id
                continue
            fields = await store_audio(self.store, self._audio_file(raw, where), "audio/mpeg")
            transcript = raw["transcript"].strip()
            try:
                payload = s.AudioAssetCreate(
                    title=raw["title"],
                    cefr_level=level,
                    transcript=transcript,
                    segments=[s.Segment(start_ms=0, end_ms=fields["duration_ms"], text=transcript)],
                    speakers=raw["speakers"],
                    licence=raw["licence"],
                    licence_url=raw.get("licence_url"),
                    attribution=raw.get("attribution"),
                    source_url=raw["source"],
                )
            except ValidationError as exc:
                raise ContentError(f"{where}: {exc}") from exc
            asset = await self._create("recording", AudioAsset, payload)
            for name, value in fields.items():
                setattr(asset, name, value)
            self.audio[raw["key"]] = asset.id  # type: ignore[attr-defined]
        for raw in data.get("scripts", []):
            where = f"{path.name} script {raw.get('key')}"
            existing = await self._find(AudioAsset, title=raw["title"], storage_key=None)
            if existing:
                self.report.skipped["script"] += 1
                self.audio[raw["key"]] = existing.id
                continue
            try:
                payload = s.AudioAssetCreate(
                    title=raw["title"],
                    cefr_level=level,
                    transcript=raw["transcript"].strip(),
                    speakers=raw["speakers"],
                    notes=raw.get("notes"),
                )
            except ValidationError as exc:
                raise ContentError(f"{where}: {exc}") from exc
            asset = await self._create("script", AudioAsset, payload)
            self.audio[raw["key"]] = asset.id  # type: ignore[attr-defined]
        await self.course_data(data["course"], level, path.name)

    async def course(self, path: Path) -> None:
        data = read_yaml(path)
        await self.course_data(data, data["level"], path.name)

    async def course_data(self, data: dict[str, Any], level: str, name: str) -> None:
        course = await self._find(Course, slug=data["slug"])
        if course:
            self.report.skipped["course"] += 1
        else:
            course = await self._create(  # type: ignore[assignment]
                "course",
                Course,
                s.CourseCreate(
                    slug=data["slug"],
                    title=data["title"],
                    cefr_level=level,  # type: ignore[arg-type]
                    description=data.get("description"),
                ),
            )
        assert course is not None  # noqa: S101 (narrowing for the type checker)
        for c_pos, chapter in enumerate(data["chapters"], 1):
            module = await self._find(CourseModule, course_id=course.id, position=c_pos)
            if module:
                self.report.skipped["chapter"] += 1
            else:
                module = await self._create(  # type: ignore[assignment]
                    "chapter",
                    CourseModule,
                    s.ModuleCreate(
                        course_id=course.id,
                        title=chapter["title"],
                        description=chapter.get("description"),
                        position=c_pos,
                    ),
                )
            assert module is not None  # noqa: S101
            for l_pos, raw in enumerate(chapter["lessons"], 1):
                await self._lesson(
                    module.id, l_pos, raw, level, f"{name} chapter {c_pos} lesson {l_pos}"
                )

    async def _lesson(
        self, module_id: uuid.UUID, position: int, raw: dict[str, Any], level: str, where: str
    ) -> None:
        if await self._find(Lesson, module_id=module_id, position=position):
            self.report.skipped["lesson"] += 1
            return
        try:
            lesson = await self._create(
                "lesson",
                Lesson,
                s.LessonCreate(
                    module_id=module_id,
                    title=raw["title"],
                    objective=raw.get("objective"),
                    estimated_minutes=raw.get("minutes", 15),
                    position=position,
                    grammar_topic_ids=[self._topic(t, where) for t in raw.get("grammar", [])],
                ),
            )
        except ValidationError as exc:
            raise ContentError(f"{where}: {exc}") from exc
        lesson_id: uuid.UUID = lesson.id  # type: ignore[attr-defined]
        blocks = [
            self._block(b, f"{where} block {i}") for i, b in enumerate(raw.get("blocks", []), 1)
        ]
        spec = raw.get("exercise")
        if spec:
            exercise = await self._create(
                "exercise",
                Exercise,
                s.ExerciseCreate(
                    lesson_id=lesson_id,
                    position=1,
                    title=spec["title"],
                    kind=ExerciseKind.QUIZ,
                    skill=spec.get("skill", "grammar"),
                    cefr_level=level,  # type: ignore[arg-type]
                    instructions=en(spec.get("instructions", "Choose or write the right answer.")),
                    pass_mark_percent=spec.get("pass_mark", 70),
                ),
            )
            await self._questions(exercise.id, spec["questions"], f"{where} exercise")  # type: ignore[attr-defined]
            blocks.append(s.ExerciseBlock(exercise_id=exercise.id))  # type: ignore[attr-defined]
        for position_in_lesson, block in enumerate(blocks, 1):
            await self._create(
                "lesson block",
                LessonContent,
                s.LessonContentCreate(
                    lesson_id=lesson_id, position=position_in_lesson, block=block
                ),
            )

    async def exam_paper(self, path: Path) -> None:
        """A practice paper (docs/EXAMS.md): its exam recordings, as scripts until they are
        voiced, and the paper itself as a draft."""
        try:
            paper = read_paper(path)
        except (PaperError, KeyError, TypeError, ValueError) as exc:
            raise ContentError(f"{path.name}: {exc}") from exc
        if await self._find(ExamPaper, slug=paper.slug):
            self.report.skipped["exam paper"] += 1
            return
        assets: dict[str, uuid.UUID] = {}
        for script in paper.scripts:
            existing = await self._find(AudioAsset, title=script.title)
            if existing:
                self.report.skipped["exam recording"] += 1
                assets[script.id] = existing.id
                continue
            payload = s.AudioAssetCreate(
                title=script.title,
                cefr_level=paper.level,  # type: ignore[arg-type]
                transcript=script.transcript,
                speakers=script.speakers,
                is_synthetic=True,
                purpose=AudioPurpose.EXAM,
                licence=AudioLicence.OWNED,
                notes=EXAM_AUDIO_NOTE,
            )
            asset = await self._create("exam recording", AudioAsset, payload)
            assets[script.id] = asset.id  # type: ignore[attr-defined]
        try:
            body = body_with_assets(paper, assets)
            payload_paper = s.ExamPaperCreate(
                slug=paper.slug,
                title=paper.title,
                blueprint=paper.blueprint,
                cefr_level=paper.level,  # type: ignore[arg-type]
                body=body,
            )
        except (PaperError, ValidationError) as exc:
            raise ContentError(f"{path.name}: {exc}") from exc
        created = await self._create("exam paper", ExamPaper, payload_paper)
        structure = [
            b
            for b in await self.service.paper_blockers(created)  # type: ignore[arg-type]
            if not b.startswith("Publish the recording")
        ]
        if structure:
            raise ContentError(f"{path.name} doesn't match its blueprint: " + " ".join(structure))

    async def finish(self, publish_unreviewed: bool) -> None:
        """Submits every new item for review, and optionally publishes it unreviewed."""
        for kind, item in self.new_items:
            try:
                if publish_unreviewed:
                    await self.service.publish(item, UNREVIEWED_NOTE, reviewed=False)
                    self.report.published[kind] += 1
                else:
                    await self.service.submit_for_review(item)
                    item.review_note = REVIEW_NOTE  # type: ignore[attr-defined]
            except AppError as exc:
                if exc.code not in WAITING_CODES:
                    raise
                # A script, or a lesson or exercise that plays one: it stays a draft.
                item.review_note = WAITING_NOTE  # type: ignore[attr-defined]
                self.report.waiting[kind] += 1
        await self.session.flush()


def level_files(content_dir: Path, kind: str, levels: list[str]) -> list[Path]:
    return [p for level in levels if (p := content_dir / f"{kind}-{level}.yaml").exists()]


LOCAL_DATABASE_HOSTS = {"localhost", "127.0.0.1", "::1", "postgres", "host.docker.internal"}


def check_unreviewed_allowed(settings: Settings) -> None:
    """--publish-unreviewed needs an explicitly local or test environment *and* a database on
    this machine, so a missing environment variable can never publish to a real database."""
    explicit = "environment" in settings.model_fields_set
    if not explicit or settings.environment not in (Environment.LOCAL, Environment.TEST):
        raise ContentError(
            "--publish-unreviewed needs DEUTSCHAI_ENVIRONMENT set to local or test; "
            "publish reviewed content from the admin app instead"
        )
    host = make_url(str(settings.database_url)).host or ""
    if host not in LOCAL_DATABASE_HOSTS:
        raise ContentError(
            f"--publish-unreviewed only writes to a local database, not {host!r}; "
            "publish reviewed content from the admin app instead"
        )


async def run(
    settings: Settings,
    content_dir: Path,
    *,
    publish_unreviewed: bool = False,
    levels: list[str] | None = None,
    check: bool = False,
) -> Report:
    """Imports the given levels (default: all, in order). ``check`` validates and rolls back."""
    if publish_unreviewed:
        check_unreviewed_allowed(settings)
    url, options = engine_options(settings)
    engine = create_async_engine(url, **options)
    try:
        async with async_sessionmaker(engine, expire_on_commit=False)() as session:
            store = (
                MemoryObjectStore()
                if check
                else build_object_store(settings, settings.content_audio_bucket)
            )
            importer = Importer(session, store)
            chosen = levels or ["a1", "a2", "b1", "b2", "c1"]
            # Vocabulary first: grammar drills and lessons refer to words.
            for path in level_files(content_dir, "vocabulary", chosen):
                await importer.vocabulary(path)
            for path in level_files(content_dir, "grammar", chosen):
                await importer.grammar(path)
            for path in level_files(content_dir, "course", chosen):
                await importer.course(path)
            for path in level_files(content_dir, "listening", chosen):
                await importer.listening(path)
            for path in paper_files(content_dir / "exams"):
                if path.stem.split("-")[1] in chosen:
                    await importer.exam_paper(path)
            await importer.finish(publish_unreviewed)
            if check:
                await session.rollback()
            else:
                await session.commit()
            return importer.report
    finally:
        await engine.dispose()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dir", type=Path, default=CONTENT_DIR, help="content directory")
    parser.add_argument(
        "--level",
        action="append",
        choices=["a1", "a2", "b1", "b2", "c1"],
        help="only these levels (repeatable)",
    )
    parser.add_argument("--check", action="store_true", help="validate everything, then roll back")
    parser.add_argument(
        "--publish-unreviewed",
        action="store_true",
        help="publish without review (local and test environments only)",
    )
    args = parser.parse_args(argv)
    try:
        report = asyncio.run(
            run(
                get_settings(),
                args.dir,
                publish_unreviewed=args.publish_unreviewed,
                levels=args.level,
                check=args.check,
            )
        )
    except ContentError as exc:
        print(f"Content error: {exc}", file=sys.stderr)
        return 1
    for line in report.lines():
        print(line)
    if args.check:
        print("Check only: nothing was saved.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
