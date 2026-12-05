"""Typed application settings loaded from environment variables (prefix ``DEUTSCHAI_``)."""

import json
from enum import StrEnum
from functools import lru_cache
from typing import Annotated, Any, Literal

from pydantic import (
    AnyHttpUrl,
    Field,
    PostgresDsn,
    RedisDsn,
    SecretStr,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Environment(StrEnum):
    LOCAL = "local"
    TEST = "test"
    STAGING = "staging"
    PRODUCTION = "production"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="DEUTSCHAI_",
        env_file=".env",
        env_file_encoding="utf-8",
        # "KEY=" in an .env file means "not set" (the templates leave optional values blank).
        env_ignore_empty=True,
        extra="ignore",
    )

    environment: Environment = Environment.LOCAL
    service_name: str = "deutschai-api"
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"
    log_format: Literal["json", "console"] = "json"

    # PostgreSQL (Supabase-managed in staging and production). Must use the asyncpg driver.
    database_url: PostgresDsn
    database_pool_size: int = Field(default=10, ge=1, le=100)
    database_max_overflow: int = Field(default=10, ge=0, le=100)
    # True when connecting through Supavisor/PgBouncer in transaction mode: server-side
    # prepared statements cannot be reused across transactions, so caching is disabled.
    database_uses_transaction_pooler: bool = False

    redis_url: RedisDsn

    # Supabase Auth. Production uses asymmetric signing keys verified through JWKS.
    supabase_url: AnyHttpUrl | None = None
    # Where this server reaches Supabase when that differs from the public URL that tokens
    # name as their issuer, for example http://host.docker.internal:58321 when the API runs
    # in Docker and the Supabase CLI stack runs on the host. Used only to fetch the JWKS.
    supabase_internal_url: AnyHttpUrl | None = None
    supabase_jwt_audience: str = "authenticated"
    # Legacy shared secret (HS256). Accepted only outside staging and production,
    # for example with the local Supabase CLI stack.
    supabase_jwt_secret: SecretStr | None = None
    jwks_cache_seconds: int = Field(default=600, ge=30)

    # --- AI gateway (modules/ai). Keys live only here, on the server: never in web or mobile
    # bundles. A provider without a key is simply not available to the router.
    openai_api_key: SecretStr | None = None
    gemini_api_key: SecretStr | None = None
    # HMAC key for the pseudonymous user ID sent to providers for abuse monitoring.
    ai_pseudonym_key: SecretStr | None = None
    # Per learner: requests per minute and estimated spend per UTC day (USD).
    ai_user_requests_per_minute: int = Field(default=20, ge=1, le=1000)
    ai_user_daily_budget_usd: float = Field(default=0.50, ge=0)
    # Whole service: estimated spend per UTC day (USD); 0 disables AI calls.
    ai_global_daily_budget_usd: float = Field(default=50.0, ge=0)
    # Consecutive failures that open a route's circuit breaker, and for how long (seconds).
    ai_breaker_failures: int = Field(default=5, ge=1)
    ai_breaker_open_seconds: int = Field(default=60, ge=1)
    # Whether routes not yet approved by an evaluation run may be used. Unset means yes outside
    # production and no in production; production refuses an explicit yes.
    ai_allow_unapproved_routes: bool | None = None

    # Learner intelligence. The practice experiment gives half of learners general instead of
    # personalised practice; enable it only once learners are told about it (privacy policy).
    practice_experiment_enabled: bool = False

    # --- Object storage (S3 API: AWS S3 in production, Supabase Storage's S3 endpoint locally).
    # Without an access key, objects are kept in memory (tests and quick local runs only).
    s3_endpoint_url: AnyHttpUrl | None = None  # None means AWS's own endpoint
    s3_region: str = "ap-south-1"
    s3_access_key_id: str | None = None
    s3_secret_access_key: SecretStr | None = None
    # Server-side encryption header for AWS, for example "AES256" or "aws:kms".
    s3_server_side_encryption: str | None = None
    speech_bucket: str = "speech-audio"
    # Listening lesson recordings (published content, not personal data).
    content_audio_bucket: str = "content-audio"
    # HMAC key for the time-limited audio links (an <audio> element can't send a token).
    # Required in staging and production; local runs fall back to a fixed development key.
    media_signing_key: SecretStr | None = None

    # --- Speaking (modules/speech, docs/SPEAKING.md). Speech recognition runs on this server.
    speech_whisper_model: str = "small"
    # Where faster-whisper models are cached; downloaded from Hugging Face on first use.
    speech_whisper_dir: str = ".cache/whisper"
    speech_whisper_device: Literal["cpu", "cuda", "auto"] = "cpu"
    speech_whisper_compute_type: str = "int8"
    # A style prompt for the recogniser: example text that shows it to write what was said,
    # errors and fillers included, instead of correct German. Never the expected sentence.
    speech_whisper_prompt: str | None = None
    speech_max_seconds: int = Field(default=90, ge=5, le=600)
    speech_max_upload_bytes: int = Field(default=5_000_000, ge=10_000)
    # The oldest mobile app version the API still supports; older apps are asked to update
    # (PRD PLT-FR-10). Raise it after a change older apps can't handle.
    mobile_min_version: str = Field(default="0.1.0", pattern=r"^\d+\.\d+\.\d+$")
    # Feature switches staff can flip in the console when a provider has trouble or costs run
    # high (docs/OPERATIONS.md). Off: the feature's learner routes answer 503 feature_paused.
    feature_tutor: bool = True
    feature_writing: bool = True
    feature_speaking: bool = True
    # Staff APIs need an MFA-verified session (PRD CMS-NFR-02). Turn off only for local
    # development and tests; it cannot be off in staging or production.
    staff_mfa_required: bool = True
    # Supabase service key, used only server-side to find learners by email in the support
    # console. Optional: without it, support finds learners by ID or display name.
    supabase_service_role_key: SecretStr | None = None
    # Free streak freezes per calendar month (PRD GAM-FR-02); never sold.
    streak_freezes_per_month: int = Field(default=2, ge=0, le=10)
    # Push delivery: "off" until FCM and APNs credentials exist (docs/OFFLINE.md).
    push_provider: Literal["off", "log"] = "off"
    # Audio a learner may have recognised per UTC day, in seconds.
    speech_daily_seconds_per_user: int = Field(default=1800, ge=0)
    # Kept recordings are deleted after this many days (X-NFR-11).
    speech_recording_retention_days: int = Field(default=30, ge=1, le=365)

    # Either a JSON array or a comma-separated list: different .env parsers treat quotes
    # differently, so the plain form is the most portable.
    cors_allowed_origins: Annotated[list[str], NoDecode] = Field(default_factory=list)

    @field_validator("cors_allowed_origins", mode="before")
    @classmethod
    def _parse_origins(cls, value: Any) -> Any:
        if isinstance(value, str):
            text = value.strip()
            if text.startswith("["):
                return json.loads(text)
            return [item.strip() for item in text.split(",") if item.strip()]
        return value

    @model_validator(mode="after")
    def _check_consistency(self) -> "Settings":
        if self.database_url.scheme != "postgresql+asyncpg":
            raise ValueError("DEUTSCHAI_DATABASE_URL must use the 'postgresql+asyncpg://' scheme")
        if self.environment in (Environment.STAGING, Environment.PRODUCTION):
            if self.supabase_url is None:
                raise ValueError("DEUTSCHAI_SUPABASE_URL is required in staging and production")
            if self.supabase_jwt_secret is not None:
                raise ValueError(
                    "HS256 JWT secrets are not allowed in staging and production; "
                    "use Supabase asymmetric signing keys (JWKS)"
                )
            if self.ai_pseudonym_key is None:
                raise ValueError("DEUTSCHAI_AI_PSEUDONYM_KEY is required in staging and production")
            if self.media_signing_key is None:
                raise ValueError(
                    "DEUTSCHAI_MEDIA_SIGNING_KEY is required in staging and production"
                )
            if not self.staff_mfa_required:
                raise ValueError(
                    "DEUTSCHAI_STAFF_MFA_REQUIRED cannot be false in staging and production"
                )
        if self.environment is Environment.PRODUCTION and not self.s3_access_key_id:
            raise ValueError(
                "DEUTSCHAI_S3_ACCESS_KEY_ID is required in production: recordings must be kept "
                "in object storage, not in memory"
            )
        if self.environment is Environment.PRODUCTION and self.ai_allow_unapproved_routes:
            raise ValueError(
                "DEUTSCHAI_AI_ALLOW_UNAPPROVED_ROUTES must be false in production: only routes "
                "that passed an evaluation run may serve learners"
            )
        return self

    @property
    def supabase_issuer(self) -> str | None:
        if self.supabase_url is None:
            return None
        return f"{str(self.supabase_url).rstrip('/')}/auth/v1"

    @property
    def supabase_jwks_url(self) -> str | None:
        base = self.supabase_internal_url or self.supabase_url
        if base is None or self.supabase_url is None:
            return None
        return f"{str(base).rstrip('/')}/auth/v1/.well-known/jwks.json"

    @property
    def is_production(self) -> bool:
        return self.environment is Environment.PRODUCTION

    @property
    def ai_unapproved_routes_allowed(self) -> bool:
        if self.ai_allow_unapproved_routes is not None:
            return self.ai_allow_unapproved_routes
        return not self.is_production


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]  # values come from the environment
