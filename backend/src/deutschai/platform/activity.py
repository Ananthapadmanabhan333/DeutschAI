"""Daily activity counts that modules report for motivation (docs/MOTIVATION.md).

Each module's ``public.daily_activity`` returns what the learner did per local calendar day,
as named counts (``{"lessons_completed": 2, "cards_reviewed": 40}``). The engagement module
turns them into practice minutes, XP, streaks and milestones; modules only count.
"""

from datetime import date, datetime
from typing import Any

from sqlalchemy import func
from sqlalchemy.sql import ColumnElement

DayCounts = dict[date, dict[str, float]]


def local_day(column: Any, tz: str) -> ColumnElement[date]:
    """The learner's local calendar date of a timestamp column."""
    return func.date(func.timezone(tz, column))


def add(out: DayCounts, rows: Any, name: str) -> None:
    """Adds ``(day, value)`` rows to ``out`` under ``name``."""
    for day, value in rows:
        if day is None or not value:
            continue
        counts = out.setdefault(day, {})
        counts[name] = counts.get(name, 0.0) + float(value)


def merge(*parts: DayCounts) -> DayCounts:
    out: DayCounts = {}
    for part in parts:
        for day, counts in part.items():
            target = out.setdefault(day, {})
            for name, value in counts.items():
                target[name] = target.get(name, 0.0) + value
    return out


def since_clause(column: Any, since: datetime | None) -> ColumnElement[bool]:
    """Rows from ``since`` on (all rows with a time when ``since`` is None)."""
    clause: ColumnElement[bool] = column >= since if since is not None else column.is_not(None)
    return clause
