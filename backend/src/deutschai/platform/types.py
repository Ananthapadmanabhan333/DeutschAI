"""Vocabulary shared by several modules."""

from enum import StrEnum


class CefrLevel(StrEnum):
    A1 = "A1"
    A2 = "A2"
    B1 = "B1"
    B2 = "B2"
    C1 = "C1"
    C2 = "C2"


class ExplanationLanguage(StrEnum):
    """Languages learners can read explanations in (PRD X-NFR-08)."""

    EN = "en"
    HI = "hi"
    ML = "ml"
    TA = "ta"
    TE = "te"


class UiLanguage(StrEnum):
    EN = "en"
    HI = "hi"
    ML = "ml"


class PublicationStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"
