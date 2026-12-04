"""The tutor's scaffolding rule: no answers to graded questions while they are being answered.

A learner in the middle of a graded exercise could paste a question into the tutor and get the
answer. While an attempt is in progress, requests whose words cover most of one of its
questions are refused with a clear message; the tutor can explain the question once the
attempt is submitted.
"""

import re
from collections.abc import Iterable, Sequence

_WORD = re.compile(r"\w+")
# Share of a question's distinct words that must appear in the learner's text.
COVERAGE = 0.8
# Questions with fewer distinct words are too generic to match reliably.
MIN_WORDS = 3


def words(text: str) -> set[str]:
    return {w for w in _WORD.findall(text.casefold()) if w.strip("_")}


def touches_graded_question(text: str, questions: Iterable[Sequence[str]]) -> bool:
    learner = words(text)
    if not learner:
        return False
    for parts in questions:
        for part in parts:
            question = words(part)
            if len(question) >= MIN_WORDS and len(question & learner) >= COVERAGE * len(question):
                return True
    return False
