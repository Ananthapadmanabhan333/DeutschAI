"""Everything stored about one learner, for a data-access request (DPDP Act; docs/OPERATIONS.md).

This reads every table that has a ``user_id`` column (and the user's own row) straight from
the shared metadata, plus rows that point at those rows by foreign key without carrying the
user ID themselves (product events, which carry a random analytics ID). It is a deliberate
exception to "modules talk through public.py" (ADR-001), like the cascade that deletes a
user: a complete export must not depend on each module remembering to add its tables.
Recordings and files in object storage are listed by their keys, not included. The audit log
of staff actions is staff data and is left out.
"""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.platform.models import Base

EXCLUDED = {"ops.audit_events", "ops.config_values"}


def _plain(value: Any) -> Any:
    if isinstance(value, uuid.UUID | datetime):
        return str(value)
    return value


async def export_user(session: AsyncSession, user_id: uuid.UUID) -> dict[str, Any]:
    tables: dict[str, list[dict[str, Any]]] = {}
    for table in sorted(Base.metadata.sorted_tables, key=lambda t: t.fullname):
        if table.fullname in EXCLUDED:
            continue
        if table.fullname == "identity.users":
            column = table.c.id
        elif "user_id" in table.c:
            column = table.c.user_id
        else:
            continue
        rows = (await session.execute(select(table).where(column == user_id))).mappings().all()
        if rows:
            tables[table.fullname] = [{k: _plain(v) for k, v in r.items()} for r in rows]
    # One step further: rows that reference the person's rows (not their user row) by key.
    owned = {name: rows for name, rows in tables.items() if name != "identity.users"}
    for table in sorted(Base.metadata.sorted_tables, key=lambda t: t.fullname):
        if table.fullname in EXCLUDED or table.fullname in tables or "user_id" in table.c:
            continue
        for fk in table.foreign_keys:
            parent = fk.column.table.fullname
            if parent not in owned or fk.column.name != "id":
                continue
            ids = [row["id"] for row in owned[parent]]
            rows = (await session.execute(select(table).where(fk.parent.in_(ids)))).mappings().all()
            if rows:
                tables[table.fullname] = [{k: _plain(v) for k, v in r.items()} for r in rows]
    return {
        "user_id": str(user_id),
        "exported_at": datetime.now(UTC).isoformat(),
        "note": (
            "Everything DeutschAI stores about this account, by table. Sign-in details (email, "
            "password) are kept by the sign-in service, Supabase Auth, and are not included."
        ),
        "tables": tables,
    }
