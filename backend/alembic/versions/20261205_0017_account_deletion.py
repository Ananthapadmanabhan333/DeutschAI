"""account deletion

Adds ``identity.deleted_accounts`` (a deleted account's random ID, so a sign-in token issued
before the deletion cannot create the account again) and keeps GST invoices when an account is
deleted: their links to the payment and the user are cleared instead of cascading.

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-05 21:31:51.525581+00:00

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0017"
down_revision: str | Sequence[str] | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _invoice_links(ondelete: str) -> None:
    op.drop_constraint(
        op.f("fk_invoices_payment_id_payments"), "invoices", schema="billing", type_="foreignkey"
    )
    op.drop_constraint(
        op.f("fk_invoices_user_id_users"), "invoices", schema="billing", type_="foreignkey"
    )
    op.create_foreign_key(
        op.f("fk_invoices_user_id_users"),
        "invoices",
        "users",
        ["user_id"],
        ["id"],
        source_schema="billing",
        referent_schema="identity",
        ondelete=ondelete,
    )
    op.create_foreign_key(
        op.f("fk_invoices_payment_id_payments"),
        "invoices",
        "payments",
        ["payment_id"],
        ["id"],
        source_schema="billing",
        referent_schema="billing",
        ondelete=ondelete,
    )


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "deleted_accounts",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("initiated_by", sa.String(length=8), nullable=False),
        sa.Column(
            "deleted_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "initiated_by IN ('self', 'staff')", name=op.f("ck_deleted_accounts_initiated_by")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_deleted_accounts")),
        schema="identity",
    )
    op.execute("SELECT platform.harden_table('identity.deleted_accounts'::regclass)")
    op.alter_column(
        "invoices", "payment_id", existing_type=sa.UUID(), nullable=True, schema="billing"
    )
    op.alter_column("invoices", "user_id", existing_type=sa.UUID(), nullable=True, schema="billing")
    _invoice_links("SET NULL")


def downgrade() -> None:
    """Downgrade schema. Refuses while invoices of deleted accounts exist: they must be kept
    (tax law), and the old schema has no place for them."""
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM billing.invoices WHERE user_id IS NULL OR payment_id IS NULL
            ) THEN
                RAISE EXCEPTION 'invoices of deleted accounts exist; they cannot be dropped';
            END IF;
        END $$
        """
    )
    _invoice_links("CASCADE")
    op.alter_column(
        "invoices", "user_id", existing_type=sa.UUID(), nullable=False, schema="billing"
    )
    op.alter_column(
        "invoices", "payment_id", existing_type=sa.UUID(), nullable=False, schema="billing"
    )
    op.drop_table("deleted_accounts", schema="identity")
