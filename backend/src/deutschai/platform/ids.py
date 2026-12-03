"""Time-ordered UUIDs (UUIDv7, RFC 9562) for primary keys.

Python 3.13's ``uuid`` module and PostgreSQL 17 have no UUIDv7 generator, so IDs are created
in the application. Time ordering keeps B-tree inserts local and makes IDs safe to create on
clients (offline sync events).
"""

import os
import time
import uuid

_RAND_A_MASK = (1 << 12) - 1
_RAND_B_MASK = (1 << 62) - 1


def uuid7() -> uuid.UUID:
    unix_ms = time.time_ns() // 1_000_000
    rand = int.from_bytes(os.urandom(10), "big")
    value = (
        ((unix_ms & ((1 << 48) - 1)) << 80)
        | (0x7 << 76)
        | (((rand >> 62) & _RAND_A_MASK) << 64)
        | (0b10 << 62)
        | (rand & _RAND_B_MASK)
    )
    return uuid.UUID(int=value)
