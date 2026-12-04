"""Exam papers: original practice papers written to a blueprint (docs/EXAMS.md).

A paper is publishable content like a lesson. Its body holds every module's parts: texts,
listening recordings, items with their answers and explanations, and the writing or speaking
task each productive part uses. A draft may be incomplete; ``paper_blockers`` lists, in
words, everything that still stops it matching its blueprint, and a paper can only be
published when that list is empty (PRD CMS-FR-08).

Writing and speaking parts name tasks from the writing and speech catalogues. Those modules
sit above content, so their task ids are checked by the importer, the paper tests and the
exams module at run time rather than here.
"""

import uuid
from collections import Counter
from collections.abc import Mapping
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from deutschai.modules.content.exam_blueprints import BlueprintFile, Module, Part, blueprints
from deutschai.modules.content.models import AudioAsset, AudioPurpose
from deutschai.platform.types import PublicationStatus

Key = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{1,40}$")]
OptionId = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]{1,8}$")]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=400)]
Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class PaperText(_Strict):
    """A reading text, a sign, an ad or a form, in German."""

    id: Key
    title: Short | None = None
    body: Body


class PaperAudio(_Strict):
    """A listening text: a recording in the content library, used for exams."""

    id: Key
    asset_id: uuid.UUID


class PaperOption(_Strict):
    id: OptionId
    text: Short
    # For matching: the option is a whole text (an ad, a web page) shown in the part.
    text_id: Key | None = None


class PaperItem(_Strict):
    id: Key
    prompt: Short
    text_id: Key | None = None  # the text this item is about
    audio_id: Key | None = None  # the recording this item is about (listening)
    options: list[PaperOption] | None = Field(default=None, min_length=2, max_length=12)
    correct: OptionId | None = None  # single choice
    accepted: list[Short] | None = Field(default=None, min_length=1, max_length=8)  # gap fill
    explanation: Short | None = None  # English, shown after practice answers


class PaperPart(_Strict):
    key: Key
    instructions: Short  # German, as in the exam
    instructions_en: Short
    texts: list[PaperText] = Field(default_factory=list, max_length=12)
    audio: list[PaperAudio] = Field(default_factory=list, max_length=12)
    items: list[PaperItem] = Field(default_factory=list, max_length=40)
    writing_task_id: Key | None = None
    speaking_task_id: Key | None = None


class PaperModule(_Strict):
    key: Key
    parts: list[PaperPart] = Field(default_factory=list, max_length=8)


class PaperBody(_Strict):
    modules: list[PaperModule] = Field(default_factory=list, max_length=6)

    def module(self, key: str) -> PaperModule | None:
        return next((m for m in self.modules if m.key == key), None)

    def audio_ids(self) -> list[uuid.UUID]:
        return [a.asset_id for m in self.modules for p in m.parts for a in p.audio]


def structure_blockers(body: PaperBody, blueprint: BlueprintFile, level: str) -> list[str]:
    """Where the paper doesn't match its blueprint, in words (empty: it matches)."""
    out: list[str] = []
    if level != blueprint.level.value:
        out.append(f"The paper is {level} but {blueprint.short_name} is {blueprint.level.value}.")
    item_ids = Counter(i.id for m in body.modules for p in m.parts for i in p.items)
    if repeated := sorted(k for k, n in item_ids.items() if n > 1):
        out.append(f"Item ids repeat: {', '.join(repeated)}.")
    expected = [m.key for m in blueprint.modules]
    given = [m.key for m in body.modules]
    if missing := [k for k in expected if k not in given]:
        out.append(f"Add the modules {', '.join(missing)}.")
    if extra := [k for k in given if k not in expected]:
        out.append(f"{blueprint.short_name} has no modules {', '.join(extra)}.")
    for module in body.modules:
        spec = blueprint.module(module.key)
        if spec is None:
            continue
        parts = [p.key for p in module.parts]
        if missing := [p.key for p in spec.parts if p.key not in parts]:
            out.append(f"{spec.title}: add {', '.join(missing)}.")
        for part in module.parts:
            part_spec = spec.part(part.key)
            if part_spec is None:
                out.append(f"{spec.title}: the blueprint has no part {part.key}.")
                continue
            out.extend(_part_blockers(f"{spec.title} {part_spec.title}", part, part_spec, spec))
    return out


def _part_blockers(where: str, part: PaperPart, spec: Part, module: Module) -> list[str]:
    out: list[str] = []
    texts = {t.id for t in part.texts}
    audio = {a.id for a in part.audio}
    if spec.task == "writing":
        if not part.writing_task_id:
            out.append(f"{where}: choose the writing task.")
        if part.items or part.speaking_task_id:
            out.append(f"{where}: a writing part has only its writing task.")
        return out
    if spec.task == "speaking":
        if not part.speaking_task_id:
            out.append(f"{where}: choose the speaking task.")
        if part.items or part.writing_task_id:
            out.append(f"{where}: a speaking part has only its speaking task.")
        return out
    if part.writing_task_id or part.speaking_task_id:
        out.append(f"{where}: only writing and speaking parts have tasks.")
    if len(part.items) != spec.items:
        out.append(f"{where}: needs {spec.items} items, has {len(part.items)}.")
    listening = module.skill == "listening"
    if not listening and part.audio:
        out.append(f"{where}: only listening parts have recordings.")
    for item in part.items:
        label = f"{where} item {item.id}"
        if spec.task == "single_choice":
            if not item.options or item.correct is None:
                out.append(f"{label}: give the options and the correct one.")
            else:
                ids = [o.id for o in item.options]
                if len(set(ids)) != len(ids):
                    out.append(f"{label}: option ids repeat.")
                if item.correct not in ids:
                    out.append(f"{label}: the correct answer is not one of the options.")
                for option in item.options:
                    if option.text_id and option.text_id not in texts:
                        out.append(f"{label}: option {option.id} names a missing text.")
            if item.accepted:
                out.append(f"{label}: choice items have no accepted answers.")
        elif spec.task == "gap_fill":
            if not item.accepted:
                out.append(f"{label}: give the accepted answers.")
            if item.options or item.correct:
                out.append(f"{label}: gap items have no options.")
        if item.text_id and item.text_id not in texts:
            out.append(f"{label}: names a text the part doesn't have.")
        if listening and (item.audio_id is None or item.audio_id not in audio):
            out.append(f"{label}: choose the recording it is about.")
        if not listening and item.audio_id:
            out.append(f"{label}: only listening items play a recording.")
    return out


def audio_blockers(body: PaperBody, assets: Mapping[uuid.UUID, AudioAsset]) -> list[str]:
    out = []
    for asset_id in body.audio_ids():
        asset = assets.get(asset_id)
        if asset is None:
            out.append(f"Recording {asset_id} doesn't exist.")
        elif asset.purpose is not AudioPurpose.EXAM:
            out.append(f'"{asset.title}" is lesson audio; exam papers use exam recordings.')
        elif asset.status is not PublicationStatus.PUBLISHED:
            out.append(f'Publish the recording "{asset.title}" first.')
    return out


def paper_blockers(
    blueprint_key: str, level: str, body: PaperBody, assets: Mapping[uuid.UUID, AudioAsset]
) -> list[str]:
    blueprint = blueprints().get(blueprint_key)
    if blueprint is None:
        return [f"There is no blueprint {blueprint_key}."]
    return structure_blockers(body, blueprint, level) + audio_blockers(body, assets)
