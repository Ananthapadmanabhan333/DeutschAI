"""Verification of Supabase Auth access tokens.

Staging and production use Supabase's asymmetric signing keys: tokens are verified against
the project's public JWKS (``<SUPABASE_URL>/auth/v1/.well-known/jwks.json``), cached and
refreshed when an unknown key ID appears. The legacy HS256 shared secret is accepted only in
local and test environments (for example with the Supabase CLI stack).
"""

import asyncio
import time
import uuid
from dataclasses import dataclass, field
from typing import Annotated, Any

import httpx
import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt.types import Options

from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError

ASYMMETRIC_ALGORITHMS = ("RS256", "ES256", "EdDSA")


@dataclass(frozen=True)
class Principal:
    """The authenticated caller. Deliberately excludes contact details (email, phone)."""

    user_id: uuid.UUID
    role: str
    aal: str | None
    session_id: str | None
    app_roles: tuple[str, ...] = field(default_factory=tuple)


class TokenError(Exception):
    pass


class JwtVerifier:
    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self._settings = settings
        self._http = http_client
        self._jwks: jwt.PyJWKSet | None = None
        self._jwks_fetched_at = 0.0
        self._lock = asyncio.Lock()

    async def _load_jwks(self, *, force: bool = False) -> jwt.PyJWKSet:
        url = self._settings.supabase_jwks_url
        if url is None:
            raise TokenError("Supabase URL is not configured; cannot verify asymmetric tokens")
        fresh = (time.monotonic() - self._jwks_fetched_at) < self._settings.jwks_cache_seconds
        if self._jwks is not None and fresh and not force:
            return self._jwks
        async with self._lock:
            if self._jwks is not None and not force and fresh:
                return self._jwks
            client = self._http or httpx.AsyncClient(timeout=5)
            try:
                response = await client.get(url)
                response.raise_for_status()
                self._jwks = jwt.PyJWKSet.from_dict(response.json())
                self._jwks_fetched_at = time.monotonic()
            except (httpx.HTTPError, jwt.PyJWTError, ValueError) as exc:
                raise TokenError("Could not load the signing keys") from exc
            finally:
                if self._http is None:
                    await client.aclose()
            return self._jwks

    async def _key_for(self, kid: str | None) -> Any:
        jwks = await self._load_jwks()
        for attempt in range(2):
            for key in jwks.keys:
                if kid is None or key.key_id == kid:
                    return key.key
            if attempt == 0:
                jwks = await self._load_jwks(force=True)  # key rotation: refresh once
        raise TokenError("Unknown signing key")

    async def verify(self, token: str) -> Principal:
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise TokenError("Malformed token") from exc

        algorithm = header.get("alg")
        options: Options = {"require": ["exp", "sub", "aud"]}
        issuer = self._settings.supabase_issuer
        audience = self._settings.supabase_jwt_audience
        try:
            if algorithm == "HS256":
                secret = self._settings.supabase_jwt_secret
                if secret is None:
                    raise TokenError("HS256 tokens are not accepted in this environment")
                claims = jwt.decode(
                    token,
                    secret.get_secret_value(),
                    algorithms=["HS256"],
                    audience=audience,
                    issuer=issuer,
                    options=options,
                )
            elif algorithm in ASYMMETRIC_ALGORITHMS:
                key = await self._key_for(header.get("kid"))
                claims = jwt.decode(
                    token,
                    key,
                    algorithms=[algorithm],
                    audience=audience,
                    issuer=issuer,
                    options=options,
                )
            else:
                raise TokenError("Unsupported signing algorithm")
        except jwt.PyJWTError as exc:
            raise TokenError(str(exc)) from exc

        try:
            user_id = uuid.UUID(str(claims["sub"]))
        except ValueError as exc:
            raise TokenError("Subject is not a user ID") from exc
        roles = claims.get("app_roles") or []
        return Principal(
            user_id=user_id,
            role=str(claims.get("role", "")),
            aal=claims.get("aal"),
            session_id=claims.get("session_id"),
            app_roles=tuple(str(r) for r in roles) if isinstance(roles, list) else (),
        )


_bearer = HTTPBearer(auto_error=False)


async def get_principal(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> Principal:
    """FastAPI dependency that requires a valid Supabase access token."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AppError(status=401, code="unauthenticated", title="Authentication required")
    verifier: JwtVerifier = request.app.state.jwt_verifier
    try:
        return await verifier.verify(credentials.credentials)
    except TokenError as exc:
        raise AppError(
            status=401,
            code="unauthenticated",
            title="Authentication required",
            detail="The access token is invalid or expired.",
        ) from exc


CurrentPrincipal = Annotated[Principal, Depends(get_principal)]
