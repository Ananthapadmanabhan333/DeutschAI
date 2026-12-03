"""Integration tests run against real PostgreSQL and Redis.

Start them with:  docker compose -f infrastructure/docker/compose.yaml up -d postgres redis
and set DEUTSCHAI_TEST_DATABASE_URL / DEUTSCHAI_TEST_REDIS_URL (see backend/.env.example).
Without those variables the tests are skipped, never faked.
"""

import os

import pytest

from deutschai.platform.config import Settings
from tests.conftest import make_settings


@pytest.fixture
def integration_settings() -> Settings:
    database_url = os.getenv("DEUTSCHAI_TEST_DATABASE_URL")
    redis_url = os.getenv("DEUTSCHAI_TEST_REDIS_URL")
    if not database_url or not redis_url:
        pytest.skip("DEUTSCHAI_TEST_DATABASE_URL and DEUTSCHAI_TEST_REDIS_URL are not set")
    return make_settings(database_url=database_url, redis_url=redis_url)
