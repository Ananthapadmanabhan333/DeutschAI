"""--publish-unreviewed must never reach a real database by accident."""

from typing import Any

import pytest

from deutschai.content_import import ContentError, check_unreviewed_allowed
from deutschai.platform.config import Environment, Settings
from tests.conftest import PAYMENTS, make_settings

LOCAL_DB = "postgresql+asyncpg://u:p@127.0.0.1:55432/deutschai"


def test_local_environment_and_local_database_are_allowed() -> None:
    check_unreviewed_allowed(make_settings(environment=Environment.LOCAL, database_url=LOCAL_DB))
    check_unreviewed_allowed(make_settings(environment=Environment.TEST, database_url=LOCAL_DB))


def test_environment_must_be_set_explicitly(monkeypatch: pytest.MonkeyPatch) -> None:
    # Without DEUTSCHAI_ENVIRONMENT the setting falls back to "local"; that must not count.
    monkeypatch.delenv("DEUTSCHAI_ENVIRONMENT", raising=False)
    values: dict[str, Any] = {
        "database_url": LOCAL_DB,
        "redis_url": "redis://127.0.0.1:1/0",
        "supabase_url": "https://example.supabase.co",
    }
    settings = Settings(_env_file=None, **values)  # type: ignore[call-arg]
    assert settings.environment is Environment.LOCAL
    with pytest.raises(ContentError, match="DEUTSCHAI_ENVIRONMENT"):
        check_unreviewed_allowed(settings)


@pytest.mark.parametrize("environment", [Environment.STAGING, Environment.PRODUCTION])
def test_shared_environments_are_refused(environment: Environment) -> None:
    with pytest.raises(ContentError):
        check_unreviewed_allowed(
            make_settings(
                environment=environment,
                database_url=LOCAL_DB,
                supabase_jwt_secret=None,
                ai_pseudonym_key="k" * 32,
                s3_access_key_id="key",
                media_signing_key="m" * 32,
                **PAYMENTS,
            )
        )


def test_remote_database_is_refused_even_in_local() -> None:
    remote = "postgresql+asyncpg://u:p@db.abcdefgh.supabase.co:5432/postgres"
    with pytest.raises(ContentError, match="local database"):
        check_unreviewed_allowed(make_settings(environment=Environment.LOCAL, database_url=remote))
