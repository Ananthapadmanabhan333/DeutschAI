import uuid
from datetime import datetime
from enum import StrEnum
from typing import Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from deutschai.platform.models import Base, CreatedAt, Timestamps, UUIDPrimaryKey, str_enum

SCHEMA = "tutor"
USERS = "identity.users.id"


class ConversationMode(StrEnum):
    QA = "qa"  # "Ask the tutor": corrections, explanations, translations, practice
    ROLE_PLAY = "role_play"  # a conversation in one of the scenarios (scenarios.yaml)


class ConversationStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"


class MessageRole(StrEnum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"


class MessageKind(StrEnum):
    """What a message holds. Tool results keep their structured answer in ``payload``."""

    TEXT = "text"
    CORRECTION = "correction"
    GRAMMAR = "grammar"
    TRANSLATION = "translation"
    WORD = "word"
    SENTENCES = "sentences"
    EXERCISES = "exercises"


class AIConversation(UUIDPrimaryKey, Timestamps, Base):
    __tablename__ = "ai_conversations"
    __table_args__ = (
        UniqueConstraint("id", "user_id"),
        CheckConstraint(
            "scenario_code IS NULL OR scenario_code ~ '^[a-z0-9_]{2,80}$'",
            name="scenario_code_format",
        ),
        Index("ix_ai_conversations_user_created", "user_id", text("created_at DESC")),
        {"schema": SCHEMA},
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    mode: Mapped[ConversationMode] = mapped_column(
        str_enum(ConversationMode, "mode", 16), nullable=False
    )
    title: Mapped[str | None] = mapped_column(String(120))
    scenario_code: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[ConversationStatus] = mapped_column(
        str_enum(ConversationStatus, "status", 16),
        default=ConversationStatus.ACTIVE,
        nullable=False,
    )
    last_message_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AIMessage(UUIDPrimaryKey, CreatedAt, Base):
    """``provider``, ``model`` and ``prompt_version`` trace every AI reply (PRD section 9.2)."""

    __tablename__ = "ai_messages"
    __table_args__ = (
        ForeignKeyConstraint(
            ["conversation_id", "user_id"],
            [f"{SCHEMA}.ai_conversations.id", f"{SCHEMA}.ai_conversations.user_id"],
            ondelete="CASCADE",
            name="fk_ai_messages_conversation_owner",
        ),
        CheckConstraint("char_length(content) BETWEEN 1 AND 20000", name="content_length"),
        CheckConstraint("input_tokens >= 0 AND output_tokens >= 0", name="tokens_non_negative"),
        CheckConstraint(
            "role = 'assistant' OR (provider IS NULL AND model IS NULL AND prompt_version IS NULL)",
            name="ai_metadata_only_on_assistant",
        ),
        CheckConstraint(
            "kind = 'text' OR role <> 'assistant' OR payload IS NOT NULL",
            name="tool_answers_have_payload",
        ),
        CheckConstraint(
            "payload IS NULL OR jsonb_typeof(payload) = 'object'", name="payload_is_object"
        ),
        Index("ix_ai_messages_conversation_created", "conversation_id", "created_at"),
        Index("ix_ai_messages_reply_to", "reply_to_id"),
        Index("ix_ai_messages_user", "user_id"),
        {"schema": SCHEMA},
    )

    conversation_id: Mapped[uuid.UUID] = mapped_column(nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey(USERS, ondelete="CASCADE"), nullable=False
    )
    role: Mapped[MessageRole] = mapped_column(str_enum(MessageRole, "role", 16), nullable=False)
    kind: Mapped[MessageKind] = mapped_column(
        str_enum(MessageKind, "kind", 16),
        default=MessageKind.TEXT,
        server_default=MessageKind.TEXT.value,
        nullable=False,
    )
    content: Mapped[str] = mapped_column(Text, nullable=False)
    # Structured answer of a tool (validated output model), or a tool request's options.
    payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB(none_as_null=True))
    # The learner message this message answers (a tool result, or feedback in a role play).
    reply_to_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey(f"{SCHEMA}.ai_messages.id", ondelete="CASCADE")
    )
    provider: Mapped[str | None] = mapped_column(String(40))
    model: Mapped[str | None] = mapped_column(String(120))
    prompt_version: Mapped[str | None] = mapped_column(String(80))
    input_tokens: Mapped[int | None] = mapped_column(Integer)
    output_tokens: Mapped[int | None] = mapped_column(Integer)
