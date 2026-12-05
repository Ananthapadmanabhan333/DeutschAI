import pytest
from pydantic import ValidationError

from deutschai.platform.config import Environment
from tests.conftest import PAYMENTS, SUPABASE_URL, make_settings


def test_requires_asyncpg_driver() -> None:
    with pytest.raises(ValidationError, match="postgresql\\+asyncpg"):
        make_settings(database_url="postgresql://user:pw@localhost:5432/db")


def test_production_requires_supabase_url() -> None:
    with pytest.raises(ValidationError, match="SUPABASE_URL is required"):
        make_settings(
            environment=Environment.PRODUCTION, supabase_url=None, supabase_jwt_secret=None
        )


def test_production_rejects_shared_jwt_secret() -> None:
    with pytest.raises(ValidationError, match="HS256 JWT secrets are not allowed"):
        make_settings(environment=Environment.PRODUCTION)


def test_production_requires_object_storage_for_recordings() -> None:
    prod = {
        "environment": Environment.PRODUCTION,
        "supabase_jwt_secret": None,
        "ai_pseudonym_key": "k" * 32,
        "media_signing_key": "m" * 32,
        **PAYMENTS,
    }
    with pytest.raises(ValidationError, match=r"OBJECT_STORE=s3 .* is required in production"):
        make_settings(**prod)
    assert make_settings(**prod, s3_access_key_id="key").uses_s3
    # On AWS the task role supplies credentials: no static keys needed.
    assert make_settings(**prod, object_store="s3").uses_s3
    with pytest.raises(ValidationError, match="required in production"):
        make_settings(**prod, object_store="memory", s3_access_key_id="key")


@pytest.mark.parametrize("environment", [Environment.STAGING, Environment.PRODUCTION])
def test_shared_environments_require_a_media_signing_key(environment: Environment) -> None:
    shared = {
        "environment": environment,
        "supabase_jwt_secret": None,
        "ai_pseudonym_key": "k" * 32,
        "s3_access_key_id": "key",
        **PAYMENTS,
    }
    with pytest.raises(ValidationError, match="MEDIA_SIGNING_KEY is required"):
        make_settings(**shared)
    assert make_settings(**shared, media_signing_key="m" * 32).media_signing_key


def test_derives_supabase_issuer_and_jwks_url() -> None:
    settings = make_settings()
    assert settings.supabase_issuer == f"{SUPABASE_URL}/auth/v1"
    assert settings.supabase_jwks_url == f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"


def test_internal_url_changes_only_where_keys_are_fetched() -> None:
    settings = make_settings(supabase_internal_url="http://host.docker.internal:58321")
    assert settings.supabase_issuer == f"{SUPABASE_URL}/auth/v1"
    assert (
        settings.supabase_jwks_url
        == "http://host.docker.internal:58321/auth/v1/.well-known/jwks.json"
    )


def test_reads_environment_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    from deutschai.platform.config import Settings

    monkeypatch.setenv("DEUTSCHAI_DATABASE_URL", "postgresql+asyncpg://u:p@db:5432/deutschai")
    monkeypatch.setenv("DEUTSCHAI_REDIS_URL", "redis://redis:6379/0")
    monkeypatch.setenv("DEUTSCHAI_CORS_ALLOWED_ORIGINS", '["http://localhost:3000"]')
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.database_url.hosts()[0]["host"] == "db"
    assert settings.cors_allowed_origins == ["http://localhost:3000"]


def test_blank_optional_values_count_as_unset(monkeypatch: pytest.MonkeyPatch) -> None:
    from deutschai.platform.config import Settings

    monkeypatch.setenv("DEUTSCHAI_DATABASE_URL", "postgresql+asyncpg://u:p@db:5432/deutschai")
    monkeypatch.setenv("DEUTSCHAI_REDIS_URL", "redis://redis:6379/0")
    monkeypatch.setenv("DEUTSCHAI_SUPABASE_URL", "")
    monkeypatch.setenv("DEUTSCHAI_SUPABASE_JWT_SECRET", "")
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.supabase_url is None
    assert settings.supabase_jwt_secret is None


@pytest.mark.parametrize(
    "raw",
    [
        '["http://localhost:3000","http://localhost:3001"]',
        "http://localhost:3000, http://localhost:3001",
        "http://localhost:3000,http://localhost:3001",
    ],
)
def test_cors_origins_accept_json_or_comma_separated(
    monkeypatch: pytest.MonkeyPatch, raw: str
) -> None:
    from deutschai.platform.config import Settings

    monkeypatch.setenv("DEUTSCHAI_DATABASE_URL", "postgresql+asyncpg://u:p@db:5432/deutschai")
    monkeypatch.setenv("DEUTSCHAI_REDIS_URL", "redis://redis:6379/0")
    monkeypatch.setenv("DEUTSCHAI_CORS_ALLOWED_ORIGINS", raw)
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.cors_allowed_origins == ["http://localhost:3000", "http://localhost:3001"]
