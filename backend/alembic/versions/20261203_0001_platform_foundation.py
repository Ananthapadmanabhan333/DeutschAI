"""Platform foundation: extensions, the platform schema and the table-hardening helper.

Revision ID: 0001
Revises:
Create Date: 2026-12-03
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Supabase installs extensions into the "extensions" schema; mirror that locally.
    op.execute("CREATE SCHEMA IF NOT EXISTS extensions")
    op.execute("CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions")
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions")
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'vector') THEN
                CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
            END IF;
        END
        $$;
        """
    )

    op.execute("CREATE SCHEMA IF NOT EXISTS platform")

    # Every application table is created through this helper (ADR-004): Row-Level Security is
    # enabled with no policies, so Supabase's client roles (anon, authenticated) can read
    # nothing even if a table were exposed. The API's own database role must have BYPASSRLS
    # or explicit policies added by the owning module.
    op.execute(
        """
        CREATE OR REPLACE FUNCTION platform.harden_table(target regclass)
        RETURNS void
        LANGUAGE plpgsql
        AS $$
        DECLARE
            client_role text;
        BEGIN
            EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', target);
            FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) THEN
                    EXECUTE format('REVOKE ALL ON %s FROM %I', target, client_role);
                END IF;
            END LOOP;
        END;
        $$;
        """
    )
    op.execute(
        "COMMENT ON FUNCTION platform.harden_table(regclass) IS "
        "'Enable deny-all RLS and revoke Supabase client-role access (ADR-004)'"
    )


def downgrade() -> None:
    op.execute("DROP FUNCTION IF EXISTS platform.harden_table(regclass)")
    op.execute("DROP SCHEMA IF EXISTS platform")
    # Extensions are left installed: other schemas (and Supabase itself) may depend on them.
