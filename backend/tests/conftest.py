import time
import uuid
from collections.abc import Iterator
from typing import Any

import jwt
import pytest
from fastapi.testclient import TestClient

from deutschai.main import create_app
from deutschai.platform.config import Environment, Settings

TEST_SECRET = "test-only-hs256-secret-with-at-least-32-bytes!!"
SUPABASE_URL = "https://example-project.supabase.co"

# Ports nothing listens on, so dependency checks fail fast in unit tests.
UNREACHABLE_DB = "postgresql+asyncpg://user:pw@127.0.0.1:1/none"
UNREACHABLE_REDIS = "redis://127.0.0.1:1/0"


# Production can't use the sandbox payment gateway (docs/BILLING.md), so settings for a
# production-like environment add a payment provider.
PAYMENTS: dict[str, Any] = {
    "billing_web_provider": "razorpay",
    "razorpay_key_id": "rzp_test_key",
    "razorpay_key_secret": "rzp_key_secret",
    "razorpay_webhook_secret": "rzp_webhook_secret",
}


def make_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "environment": Environment.TEST,
        "database_url": UNREACHABLE_DB,
        "redis_url": UNREACHABLE_REDIS,
        "supabase_url": SUPABASE_URL,
        "supabase_jwt_secret": TEST_SECRET,
        "supabase_internal_url": None,  # never inherit a local .env value
        "s3_access_key_id": None,  # objects in memory unless a test asks for storage
        "staff_mfa_required": True,  # never inherit the local development switch
        "supabase_service_role_key": None,
        "log_level": "INFO",
        "log_format": "json",
    }
    values.update(overrides)
    return Settings(**values)


def make_token(
    *,
    secret: str = TEST_SECRET,
    sub: str | None = None,
    aud: str = "authenticated",
    iss: str = f"{SUPABASE_URL}/auth/v1",
    expires_in: int = 3600,
    **claims: Any,
) -> str:
    now = int(time.time())
    payload = {
        "sub": sub or str(uuid.uuid4()),
        "aud": aud,
        "iss": iss,
        "iat": now,
        "exp": now + expires_in,
        "role": "authenticated",
        # Staff APIs need an MFA-verified session; pass aal="aal1" for one without MFA.
        "aal": "aal2",
        **claims,
    }
    return jwt.encode(payload, secret, algorithm="HS256")


@pytest.fixture
def settings() -> Settings:
    return make_settings()


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    app = create_app(settings)
    with TestClient(app, raise_server_exceptions=False) as test_client:
        yield test_client
