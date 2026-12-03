import time
import uuid
from datetime import UTC, datetime

import pytest

from deutschai.platform.errors import AppError
from deutschai.platform.ids import uuid7
from deutschai.platform.pagination import decode_cursor, encode_cursor


def test_uuid7_has_version_and_variant_bits() -> None:
    value = uuid7()
    assert value.version == 7
    assert value.variant == uuid.RFC_4122


def test_uuid7_is_time_ordered_across_milliseconds() -> None:
    first = uuid7()
    time.sleep(0.002)
    second = uuid7()
    assert first < second


def test_uuid7_embeds_the_current_unix_time() -> None:
    before = int(time.time() * 1000)
    value = uuid7()
    after = int(time.time() * 1000)
    assert before <= value.int >> 80 <= after


def test_cursor_round_trips_datetimes_uuids_and_scalars() -> None:
    values = [datetime(2026, 12, 3, 10, 0, tzinfo=UTC), uuid.uuid4(), 42, "Haus"]
    assert decode_cursor(encode_cursor(values), 4) == values


@pytest.mark.parametrize("cursor", ["not-base64!!", "W10", "eyJhIjoxfQ"])
def test_malformed_cursor_is_a_400(cursor: str) -> None:
    with pytest.raises(AppError) as excinfo:
        decode_cursor(cursor, 2)
    assert excinfo.value.status == 400
    assert excinfo.value.code == "invalid_cursor"


def test_cursor_with_wrong_length_is_rejected() -> None:
    with pytest.raises(AppError):
        decode_cursor(encode_cursor([1, 2, 3]), 2)
