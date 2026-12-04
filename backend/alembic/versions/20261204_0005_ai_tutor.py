"""ai tutor: message kinds, structured payloads and replies in tutor.ai_messages

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-04 10:00:00.000000+00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "0005"
down_revision: str | Sequence[str] | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KINDS = ("text", "correction", "grammar", "translation", "word", "sentences", "exercises")


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "ai_messages",
        sa.Column(
            "kind",
            sa.Enum(*KINDS, name="kind", native_enum=False, create_constraint=True, length=16),
            server_default="text",
            nullable=False,
        ),
        schema="tutor",
    )
    op.add_column(
        "ai_messages",
        sa.Column("payload", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        schema="tutor",
    )
    op.add_column("ai_messages", sa.Column("reply_to_id", sa.Uuid(), nullable=True), schema="tutor")
    op.create_foreign_key(
        op.f("fk_ai_messages_reply_to_id_ai_messages"),
        "ai_messages",
        "ai_messages",
        ["reply_to_id"],
        ["id"],
        source_schema="tutor",
        referent_schema="tutor",
        ondelete="CASCADE",
    )
    op.create_index(
        "ix_ai_messages_reply_to", "ai_messages", ["reply_to_id"], unique=False, schema="tutor"
    )
    op.create_check_constraint(
        op.f("ck_ai_messages_tool_answers_have_payload"),
        "ai_messages",
        "kind = 'text' OR role <> 'assistant' OR payload IS NOT NULL",
        schema="tutor",
    )
    op.create_check_constraint(
        op.f("ck_ai_messages_payload_is_object"),
        "ai_messages",
        "payload IS NULL OR jsonb_typeof(payload) = 'object'",
        schema="tutor",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(
        op.f("ck_ai_messages_payload_is_object"), "ai_messages", schema="tutor", type_="check"
    )
    op.drop_constraint(
        op.f("ck_ai_messages_tool_answers_have_payload"),
        "ai_messages",
        schema="tutor",
        type_="check",
    )
    op.drop_index("ix_ai_messages_reply_to", table_name="ai_messages", schema="tutor")
    op.drop_constraint(
        op.f("fk_ai_messages_reply_to_id_ai_messages"),
        "ai_messages",
        schema="tutor",
        type_="foreignkey",
    )
    op.drop_column("ai_messages", "reply_to_id", schema="tutor")
    op.drop_column("ai_messages", "payload", schema="tutor")
    op.drop_column("ai_messages", "kind", schema="tutor")  # drops its CHECK constraint too
