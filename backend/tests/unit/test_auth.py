import json
import time
import uuid

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from deutschai.platform.auth import JwtVerifier, TokenError
from tests.conftest import SUPABASE_URL, make_settings, make_token


def test_whoami_requires_a_token(client: TestClient) -> None:
    response = client.get("/v1/auth/whoami")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthenticated"


def test_whoami_accepts_a_valid_hs256_token(client: TestClient) -> None:
    user_id = str(uuid.uuid4())
    token = make_token(sub=user_id, app_roles=["content:edit"], aal="aal1")
    response = client.get("/v1/auth/whoami", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json() == {
        "user_id": user_id,
        "role": "authenticated",
        "aal": "aal1",
        "app_roles": ["content:edit"],
    }


@pytest.mark.parametrize(
    "token_kwargs",
    [
        {"expires_in": -10},
        {"aud": "someone-else"},
        {"iss": "https://evil.example/auth/v1"},
        {"secret": "a-different-secret-that-is-also-32-bytes-long"},
        {"sub": "not-a-uuid"},
    ],
)
def test_rejects_invalid_tokens(client: TestClient, token_kwargs: dict[str, object]) -> None:
    token = make_token(**token_kwargs)  # type: ignore[arg-type]
    response = client.get("/v1/auth/whoami", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


async def test_hs256_refused_without_configured_secret() -> None:
    verifier = JwtVerifier(make_settings(supabase_jwt_secret=None))
    with pytest.raises(TokenError, match="HS256 tokens are not accepted"):
        await verifier.verify(make_token())


def _rsa_jwk(kid: str) -> tuple[rsa.RSAPrivateKey, dict[str, object]]:
    private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(private_key.public_key()))
    jwk.update({"kid": kid, "alg": "RS256", "use": "sig"})
    return private_key, jwk


def _rs256_token(private_key: rsa.RSAPrivateKey, kid: str) -> str:
    now = int(time.time())
    return jwt.encode(
        {
            "sub": str(uuid.uuid4()),
            "aud": "authenticated",
            "iss": f"{SUPABASE_URL}/auth/v1",
            "iat": now,
            "exp": now + 600,
            "role": "authenticated",
        },
        private_key,
        algorithm="RS256",
        headers={"kid": kid},
    )


async def test_verifies_asymmetric_tokens_via_jwks_and_handles_key_rotation() -> None:
    old_key, old_jwk = _rsa_jwk("key-1")
    new_key, new_jwk = _rsa_jwk("key-2")
    served = {"keys": [old_jwk]}
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(str(request.url))
        return httpx.Response(200, json=served)

    async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as http:
        verifier = JwtVerifier(make_settings(supabase_jwt_secret=None), http)
        principal = await verifier.verify(_rs256_token(old_key, "key-1"))
        assert principal.role == "authenticated"
        assert calls == [f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"]

        await verifier.verify(_rs256_token(old_key, "key-1"))
        assert len(calls) == 1  # cached

        served = {"keys": [old_jwk, new_jwk]}  # Supabase rotates in a new key
        await verifier.verify(_rs256_token(new_key, "key-2"))
        assert len(calls) == 2  # unknown kid forced one refresh

        with pytest.raises(TokenError, match="Unknown signing key"):
            await verifier.verify(_rs256_token(new_key, "key-3"))
