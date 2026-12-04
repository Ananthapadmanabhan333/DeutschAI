"""Reading exam papers from backend/content/exams (docs/EXAMS.md).

Used by the content import (``content_import``) and by the exam voices command
(``exam_audio``). A paper file holds every module's parts; its listening texts are scripts with
a voice per line. Importing creates the paper as a draft and one exam recording per listening
text (a script until it is voiced). Writing and speaking parts name tasks from the writing and
speech catalogues, which are checked here because the content module can't see them.
"""

from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml
from pydantic import ValidationError

from deutschai.modules.content.exam_papers import PaperBody
from deutschai.modules.speech.catalog import catalog as speech_catalog
from deutschai.modules.writing.catalog import catalog as writing_catalog

EXAMS_DIR = Path(__file__).resolve().parents[2] / "content" / "exams"

# Script voices: the label in transcripts and the TTS task that speaks them.
VOICE_LABELS = {
    "f1": "Frau 1",
    "f2": "Frau 2",
    "m1": "Mann 1",
    "m2": "Mann 2",
    "announcer": "Ansage",
}
TRUTH = {"richtig": "a", "falsch": "b"}
LETTERS = "abcdefghijkl"
EXAM_AUDIO_NOTE = (
    "Exam listening text with computer-generated voices (exam.voice.* tasks). Voice it with "
    "`python -m deutschai.exam_audio`, then review and publish it."
)


class PaperError(Exception):
    pass


@dataclass(frozen=True)
class ScriptLine:
    voice: str
    text: str

    @property
    def label(self) -> str:
        return VOICE_LABELS[self.voice]


@dataclass(frozen=True)
class AudioScript:
    id: str
    title: str
    lines: list[ScriptLine]

    @property
    def transcript(self) -> str:
        if len({line.voice for line in self.lines}) == 1:
            return " ".join(line.text for line in self.lines)
        return "\n".join(f"{line.label}: {line.text}" for line in self.lines)

    @property
    def speakers(self) -> list[str]:
        seen = dict.fromkeys(line.label for line in self.lines)
        return [f"{label} (computer-generated voice)" for label in seen]


@dataclass(frozen=True)
class PaperFile:
    path: Path
    slug: str
    title: str
    blueprint: str
    level: str
    # The body with each recording's asset_id left as the script id (filled in on import).
    body: dict[str, Any]
    scripts: list[AudioScript]


def _item(raw: dict[str, Any], texts: list[dict[str, Any]], where: str) -> dict[str, Any]:
    item: dict[str, Any] = {
        "id": raw["id"],
        "prompt": raw["prompt"],
        "text_id": raw.get("text"),
        "audio_id": raw.get("audio"),
        "explanation": raw.get("explanation"),
    }
    if "truth" in raw:
        if raw["truth"] not in TRUTH:
            raise PaperError(f"{where}: truth is richtig or falsch")
        item["options"] = [{"id": "a", "text": "Richtig"}, {"id": "b", "text": "Falsch"}]
        item["correct"] = TRUTH[raw["truth"]]
    elif "options" in raw:
        options = []
        for letter, option in zip(LETTERS, raw["options"], strict=False):
            if isinstance(option, str):
                options.append({"id": letter, "text": option})
            else:
                text_id = f"{raw['id']}_{letter}"
                texts.append({"id": text_id, "title": None, "body": option["body"]})
                options.append({"id": letter, "text": option["text"], "text_id": text_id})
        item["options"] = options
        item["correct"] = raw.get("correct")
    elif "accepted" in raw:
        item["accepted"] = raw["accepted"]
    return item


def read_paper(path: Path) -> PaperFile:
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    scripts: list[AudioScript] = []
    modules = []
    writing = writing_catalog().tasks
    for module in data["modules"]:
        parts = []
        for part in module["parts"]:
            where = f"{path.name} {module['key']} {part['key']}"
            texts = list(part.get("texts", []))
            items = [_item(i, texts, f"{where} item {i.get('id')}") for i in part.get("items", [])]
            audio = []
            for index, a in enumerate(part.get("audio", []), 1):
                lines = []
                for voice, text in a["script"]:
                    if voice not in VOICE_LABELS:
                        raise PaperError(f"{where} {a['id']}: unknown voice {voice!r}")
                    lines.append(ScriptLine(voice, text))
                title = f"{data['title']} · Hören Teil {part['key'][-1]}, Text {index}"
                scripts.append(AudioScript(a["id"], title, lines))
                audio.append({"id": a["id"], "asset_id": a["id"]})
            if (task := part.get("writing_task")) and task not in writing:
                raise PaperError(f"{where}: no writing task {task!r}")
            if (task := part.get("speaking_task")) and speech_catalog().task(task) is None:
                raise PaperError(f"{where}: no speaking task {task!r}")
            parts.append(
                {
                    "key": part["key"],
                    "instructions": part["instructions"],
                    "instructions_en": part["instructions_en"],
                    "texts": texts,
                    "audio": audio,
                    "items": items,
                    "writing_task_id": part.get("writing_task"),
                    "speaking_task_id": part.get("speaking_task"),
                }
            )
        modules.append({"key": module["key"], "parts": parts})
    return PaperFile(
        path, data["slug"], data["title"], data["blueprint"], data["level"],
        {"modules": modules}, scripts,
    )  # fmt: skip


def body_with_assets(paper: PaperFile, assets: dict[str, Any]) -> PaperBody:
    """The paper body with each script id replaced by its recording's id."""
    body = {
        "modules": [
            {
                **m,
                "parts": [
                    {
                        **p,
                        "audio": [
                            {"id": a["id"], "asset_id": str(assets[a["id"]])} for a in p["audio"]
                        ],
                    }
                    for p in m["parts"]
                ],
            }
            for m in paper.body["modules"]
        ]
    }
    try:
        return PaperBody.model_validate(body)
    except ValidationError as exc:
        raise PaperError(f"{paper.path.name}: {exc}") from exc


def paper_files(directory: Path = EXAMS_DIR) -> list[Path]:
    return sorted(directory.glob("*.yaml")) if directory.exists() else []
