"""gamification: XP ledger, quests and the opt-in leaderboard

Revision ID: 0018
Revises: 0017
Create Date: 2026-12-06 20:00:00+00:00

Animation stage 10 (docs/animation/ANIMATION_ARCHITECTURE.md). Every row is derived on the
server from checked learning activity; nothing here is written from an amount a client sent.
"""

import uuid
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0018"
down_revision: str | Sequence[str] | None = "0017"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# The quest catalogue as of this migration; ``rules.QUESTS`` holds what completes each.
QUESTS = [
    ("daily_lesson", "Complete a lesson", "Finish one lesson today.", "daily", 1, 20),
    ("daily_reviews", "Review 30 words", "Review 30 vocabulary cards today.", "daily", 30, 15),
    (
        "daily_questions",
        "Answer 20 questions",
        "Answer 20 exercise or practice questions today.",
        "daily",
        20,
        15,
    ),
    ("daily_goal", "Meet your daily goal", "Reach today's practice minutes.", "daily", 1, 10),
    (
        "weekly_text",
        "Write a text",
        "Write one text this week and read its feedback.",
        "weekly",
        1,
        40,
    ),
    (
        "weekly_speaking",
        "Answer 3 speaking tasks",
        "Answer three speaking tasks aloud this week.",
        "weekly",
        3,
        40,
    ),
    ("weekly_lessons", "Complete 5 lessons", "Finish five lessons this week.", "weekly", 5, 50),
    (
        "weekly_goal_days",
        "Meet your goal on 5 days",
        "Reach your daily practice minutes on five days this week.",
        "weekly",
        5,
        50,
    ),
]


def _timestamps() -> list[sa.Column[object]]:
    return [
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "xp_ledger",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("source", sa.String(length=20), nullable=False),
        sa.Column("xp", sa.Integer(), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("xp >= 0", name=op.f("ck_xp_ledger_xp_not_negative")),
        sa.CheckConstraint("source ~ '^[a-z_]{2,20}$'", name=op.f("ck_xp_ledger_source_format")),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["identity.users.id"],
            name=op.f("fk_xp_ledger_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", "day", "source", name=op.f("pk_xp_ledger")),
        schema="engagement",
    )
    op.create_index("ix_xp_ledger_day", "xp_ledger", ["day"], unique=False, schema="engagement")

    quests = op.create_table(
        "quest_definitions",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("code", sa.String(length=60), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column(
            "period",
            sa.Enum(
                "daily",
                "weekly",
                name="period",
                native_enum=False,
                create_constraint=True,
                length=8,
            ),
            nullable=False,
        ),
        sa.Column("target", sa.Integer(), nullable=False),
        sa.Column("xp", sa.Integer(), nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "active",
                "retired",
                name="status",
                native_enum=False,
                create_constraint=True,
                length=16,
            ),
            nullable=False,
        ),
        *_timestamps(),
        sa.CheckConstraint(
            "code ~ '^[a-z0-9_]{2,60}$'", name=op.f("ck_quest_definitions_code_format")
        ),
        sa.CheckConstraint("target > 0", name=op.f("ck_quest_definitions_target_positive")),
        sa.CheckConstraint("xp BETWEEN 1 AND 200", name=op.f("ck_quest_definitions_xp_range")),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_quest_definitions")),
        sa.UniqueConstraint("code", name=op.f("uq_quest_definitions_code")),
        schema="engagement",
    )
    op.bulk_insert(
        quests,
        [
            {
                "id": uuid.uuid4(),
                "code": code,
                "title": title,
                "description": description,
                "period": period,
                "target": target,
                "xp": xp,
                "status": "active",
            }
            for code, title, description, period, target, xp in QUESTS
        ],
    )

    op.create_table(
        "quest_completions",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("quest_id", sa.Uuid(), nullable=False),
        sa.Column("period_key", sa.String(length=10), nullable=False),
        sa.Column("day", sa.Date(), nullable=False),
        sa.Column("xp", sa.Integer(), nullable=False),
        sa.Column(
            "completed_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("xp >= 0", name=op.f("ck_quest_completions_xp_not_negative")),
        sa.ForeignKeyConstraint(
            ["quest_id"],
            ["engagement.quest_definitions.id"],
            name=op.f("fk_quest_completions_quest_id_quest_definitions"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["identity.users.id"],
            name=op.f("fk_quest_completions_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint(
            "user_id", "quest_id", "period_key", name=op.f("pk_quest_completions")
        ),
        schema="engagement",
    )
    op.create_index(
        "ix_quest_completions_user_day",
        "quest_completions",
        ["user_id", "day"],
        unique=False,
        schema="engagement",
    )

    op.create_table(
        "leaderboard_members",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("alias", sa.String(length=40), nullable=False),
        sa.Column("league", sa.String(length=2), nullable=False),
        sa.Column(
            "joined_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False
        ),
        sa.CheckConstraint(
            "league IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')",
            name=op.f("ck_leaderboard_members_league_level"),
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["identity.users.id"],
            name=op.f("fk_leaderboard_members_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_leaderboard_members")),
        sa.UniqueConstraint("alias", name=op.f("uq_leaderboard_members_alias")),
        schema="engagement",
    )
    op.create_index(
        "ix_leaderboard_members_league",
        "leaderboard_members",
        ["league"],
        unique=False,
        schema="engagement",
    )

    # Deny-all RLS like every other table (ADR-004): only the API's own role reads them.
    for table in (
        "engagement.xp_ledger",
        "engagement.quest_definitions",
        "engagement.quest_completions",
        "engagement.leaderboard_members",
    ):
        op.execute(f"SELECT platform.harden_table('{table}'::regclass)")


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(
        "ix_leaderboard_members_league", table_name="leaderboard_members", schema="engagement"
    )
    op.drop_table("leaderboard_members", schema="engagement")
    op.drop_index(
        "ix_quest_completions_user_day", table_name="quest_completions", schema="engagement"
    )
    op.drop_table("quest_completions", schema="engagement")
    op.drop_table("quest_definitions", schema="engagement")
    op.drop_index("ix_xp_ledger_day", table_name="xp_ledger", schema="engagement")
    op.drop_table("xp_ledger", schema="engagement")
