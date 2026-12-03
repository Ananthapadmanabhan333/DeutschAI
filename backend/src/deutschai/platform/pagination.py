"""Cursor (keyset) pagination.

Lists are ordered by a fixed set of columns that ends with the primary key, so the order is
total. The cursor is an opaque, URL-safe encoding of the last row's sort values; the next page
continues strictly after it. Unlike OFFSET, this stays fast and stable while rows are added.
"""

import base64
import binascii
import json
import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Any, Literal

from fastapi import Depends, Query
from pydantic import BaseModel
from sqlalchemy import Select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import InstrumentedAttribute

from deutschai.platform.errors import AppError

DEFAULT_LIMIT = 20
MAX_LIMIT = 100


class Page[T](BaseModel):
    items: list[T]
    next_cursor: str | None


@dataclass(frozen=True)
class PageParams:
    limit: int
    cursor: str | None


def page_params(
    limit: Annotated[int, Query(ge=1, le=MAX_LIMIT, description="Page size")] = DEFAULT_LIMIT,
    cursor: Annotated[
        str | None, Query(max_length=512, description="Opaque cursor from `next_cursor`")
    ] = None,
) -> PageParams:
    return PageParams(limit=limit, cursor=cursor)


Pagination = Annotated[PageParams, Depends(page_params)]


def _to_json(value: Any) -> Any:
    if isinstance(value, datetime):
        return {"t": "dt", "v": value.isoformat()}
    if isinstance(value, uuid.UUID):
        return {"t": "uuid", "v": str(value)}
    if isinstance(value, int | str):
        return value
    raise TypeError(f"Unsupported cursor value: {type(value).__name__}")


def _from_json(value: Any) -> Any:
    if isinstance(value, dict):
        kind, raw = value.get("t"), value.get("v")
        if kind == "dt" and isinstance(raw, str):
            return datetime.fromisoformat(raw)
        if kind == "uuid" and isinstance(raw, str):
            return uuid.UUID(raw)
        raise ValueError("bad cursor value")
    if isinstance(value, int | str):
        return value
    raise ValueError("bad cursor value")


def encode_cursor(values: Sequence[Any]) -> str:
    raw = json.dumps([_to_json(v) for v in values], separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def decode_cursor(cursor: str, expected_length: int) -> list[Any]:
    try:
        padded = cursor + "=" * (-len(cursor) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded.encode()))
        if not isinstance(data, list) or len(data) != expected_length:
            raise ValueError("wrong length")
        return [_from_json(v) for v in data]
    except (ValueError, binascii.Error, json.JSONDecodeError) as exc:
        raise AppError(
            status=400, code="invalid_cursor", title="The pagination cursor is not valid"
        ) from exc


def _check_types(values: list[Any], columns: Sequence[InstrumentedAttribute[Any]]) -> None:
    """A cursor's values must match the column types, or the database would fail with a 500."""
    for value, column in zip(values, columns, strict=True):
        try:
            expected = column.type.python_type
        except NotImplementedError:
            continue
        # bool is an int subclass; no cursor column is boolean, so a bool is always wrong.
        if isinstance(value, bool) or not isinstance(value, expected):
            raise AppError(
                status=400, code="invalid_cursor", title="The pagination cursor is not valid"
            )


async def keyset_page[M](
    session: AsyncSession,
    stmt: Select[M],
    order_by: Sequence[InstrumentedAttribute[Any]],
    params: PageParams,
    *,
    direction: Literal["asc", "desc"] = "desc",
) -> tuple[list[M], str | None]:
    """Return one page of ``stmt`` ordered by ``order_by`` (all in ``direction``)."""
    if params.cursor:
        after = decode_cursor(params.cursor, len(order_by))
        _check_types(after, order_by)
        key = tuple_(*order_by)
        stmt = stmt.where(key < tuple_(*after) if direction == "desc" else key > tuple_(*after))
    ordering = [c.desc() if direction == "desc" else c.asc() for c in order_by]
    rows = list((await session.scalars(stmt.order_by(*ordering).limit(params.limit + 1))).all())
    if len(rows) <= params.limit:
        return rows, None
    rows = rows[: params.limit]
    last = rows[-1]
    values = [getattr(last, col.key) for col in order_by]
    return rows, encode_cursor(values)
