"""Docker-free local development services for DeutschAI.

Runs two lightweight local servers in one process:
  1. An in-memory RESP2 Redis server on 127.0.0.1:56379 (rate limits & caching).
  2. A GoTrue/Supabase-compatible ES256 Auth server on http://127.0.0.1:58321
     with real cryptographic ES256 JWTs and /.well-known/jwks.json.

State is stored under `.local-dev/` (git-ignored). For local development only.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import os
import secrets
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import jwt
import uvicorn
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI, Header, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / ".local-dev"
USERS_FILE = DATA_DIR / "auth-users.json"
KEY_FILE = DATA_DIR / "auth-es256-key.pem"

AUTH_HOST = os.environ.get("DEUTSCHAI_LOCAL_AUTH_HOST", "127.0.0.1")
AUTH_PORT = int(os.environ.get("DEUTSCHAI_LOCAL_AUTH_PORT", "8001"))
REDIS_HOST = os.environ.get("DEUTSCHAI_LOCAL_REDIS_HOST", "127.0.0.1")
REDIS_PORT = int(os.environ.get("DEUTSCHAI_LOCAL_REDIS_PORT", "16379"))
ISSUER = f"http://{AUTH_HOST}:{AUTH_PORT}/auth/v1"
KEY_ID = "local-dev-es256-1"
TOKEN_TTL_SECONDS = 3600 * 12

DEFAULT_USER_EMAIL = os.environ.get("DEUTSCHAI_SEED_EMAIL", "ananthan@deutschai.local")
DEFAULT_USER_PASSWORD = os.environ.get("DEUTSCHAI_SEED_PASSWORD", "DeutschAI2026!")
DEFAULT_USER_NAME = os.environ.get("DEUTSCHAI_SEED_NAME", "Ananthan")


# ---------------------------------------------------------------------------
# Lightweight RESP2 in-memory Redis server (127.0.0.1:56379)
# ---------------------------------------------------------------------------


@dataclass
class _Entry:
    value: str
    expires_at: float | None = None


class LocalRedisStore:
    def __init__(self) -> None:
        self._data: dict[str, _Entry] = {}

    def _get_entry(self, key: str) -> _Entry | None:
        entry = self._data.get(key)
        if entry is None:
            return None
        if entry.expires_at is not None and time.monotonic() >= entry.expires_at:
            self._data.pop(key, None)
            return None
        return entry

    def execute(self, cmd: list[str]) -> bytes:
        if not cmd:
            return b"-ERR empty command\r\n"
        op = cmd[0].upper()
        args = cmd[1:]

        if op == "PING":
            return _resp_simple(args[0]) if args else b"+PONG\r\n"
        if op in ("CLIENT", "SELECT", "AUTH", "QUIT", "COMMAND", "CONFIG"):
            return b"+OK\r\n"
        if op == "HELLO":
            return b"-ERR unknown command 'HELLO'\r\n"
        if op == "GET" and len(args) >= 1:
            entry = self._get_entry(args[0])
            return _resp_bulk(entry.value) if entry is not None else b"$-1\r\n"
        if op == "SET" and len(args) >= 2:
            key, value = args[0], args[1]
            expires_at: float | None = None
            nx = False
            xx = False
            i = 2
            while i < len(args):
                flag = args[i].upper()
                if flag == "EX" and i + 1 < len(args):
                    expires_at = time.monotonic() + float(args[i + 1])
                    i += 2
                elif flag == "PX" and i + 1 < len(args):
                    expires_at = time.monotonic() + float(args[i + 1]) / 1000.0
                    i += 2
                elif flag == "NX":
                    nx = True
                    i += 1
                elif flag == "XX":
                    xx = True
                    i += 1
                else:
                    i += 1
            exists = self._get_entry(key) is not None
            if (nx and exists) or (xx and not exists):
                return b"$-1\r\n"
            self._data[key] = _Entry(value=value, expires_at=expires_at)
            return b"+OK\r\n"
        if op == "SETEX" and len(args) >= 3:
            self._data[args[0]] = _Entry(
                value=args[2], expires_at=time.monotonic() + float(args[1])
            )
            return b"+OK\r\n"
        if op == "DEL":
            removed = 0
            for key in args:
                if self._get_entry(key) is not None:
                    self._data.pop(key, None)
                    removed += 1
            return _resp_int(removed)
        if op == "EXISTS":
            count = sum(1 for key in args if self._get_entry(key) is not None)
            return _resp_int(count)
        if op in ("INCR", "INCRBY") and len(args) >= 1:
            delta = int(args[1]) if op == "INCRBY" and len(args) >= 2 else 1
            entry = self._get_entry(args[0])
            current = int(entry.value) if entry is not None else 0
            new_val = current + delta
            self._data[args[0]] = _Entry(
                value=str(new_val),
                expires_at=entry.expires_at if entry is not None else None,
            )
            return _resp_int(new_val)
        if op in ("EXPIRE", "PEXPIRE") and len(args) >= 2:
            entry = self._get_entry(args[0])
            if entry is None:
                return _resp_int(0)
            seconds = float(args[1]) / (1000.0 if op == "PEXPIRE" else 1.0)
            entry.expires_at = time.monotonic() + seconds
            return _resp_int(1)
        if op in ("TTL", "PTTL") and len(args) >= 1:
            entry = self._get_entry(args[0])
            if entry is None:
                return _resp_int(-2)
            if entry.expires_at is None:
                return _resp_int(-1)
            remaining = max(0.0, entry.expires_at - time.monotonic())
            return _resp_int(int(remaining * (1000 if op == "PTTL" else 1)))
        if op == "FLUSHDB" or op == "FLUSHALL":
            self._data.clear()
            return b"+OK\r\n"
        return b"+OK\r\n"


def _resp_simple(text: str) -> bytes:
    return f"+{text}\r\n".encode()


def _resp_int(value: int) -> bytes:
    return f":{value}\r\n".encode()


def _resp_bulk(value: str) -> bytes:
    raw = value.encode("utf-8")
    return f"${len(raw)}\r\n".encode() + raw + b"\r\n"


async def _read_resp_command(reader: asyncio.StreamReader) -> list[str] | None:
    line = await reader.readline()
    if not line:
        return None
    if line.startswith(b"*"):
        count = int(line[1:].strip())
        parts: list[str] = []
        for _ in range(count):
            header = await reader.readline()
            if not header or not header.startswith(b"$"):
                return None
            length = int(header[1:].strip())
            data = await reader.readexactly(length + 2)
            parts.append(data[:-2].decode("utf-8", errors="replace"))
        return parts
    return line.decode("utf-8", errors="replace").strip().split()


async def _handle_redis_client(
    store: LocalRedisStore,
    reader: asyncio.StreamReader,
    writer: asyncio.StreamWriter,
) -> None:
    in_tx = False
    tx_queue: list[list[str]] = []
    try:
        while True:
            cmd = await _read_resp_command(reader)
            if cmd is None:
                break
            op = cmd[0].upper() if cmd else ""
            if op == "MULTI":
                in_tx = True
                tx_queue.clear()
                writer.write(b"+OK\r\n")
            elif op == "DISCARD":
                in_tx = False
                tx_queue.clear()
                writer.write(b"+OK\r\n")
            elif op == "EXEC":
                in_tx = False
                results = [store.execute(queued) for queued in tx_queue]
                tx_queue.clear()
                writer.write(f"*{len(results)}\r\n".encode() + b"".join(results))
            elif in_tx:
                tx_queue.append(cmd)
                writer.write(b"+QUEUED\r\n")
            else:
                writer.write(store.execute(cmd))
            await writer.drain()
    except (ConnectionError, asyncio.IncompleteReadError):
        pass
    finally:
        writer.close()


# ---------------------------------------------------------------------------
# ES256 Supabase/GoTrue-compatible Auth server (http://127.0.0.1:58321)
# ---------------------------------------------------------------------------


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _load_or_create_key() -> ec.EllipticCurvePrivateKey:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if KEY_FILE.exists():
        loaded = serialization.load_pem_private_key(KEY_FILE.read_bytes(), password=None)
        if isinstance(loaded, ec.EllipticCurvePrivateKey):
            return loaded
    key = ec.generate_private_key(ec.SECP256R1())
    KEY_FILE.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.PKCS8,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    return key


def _public_jwk(private_key: ec.EllipticCurvePrivateKey) -> dict[str, Any]:
    nums = private_key.public_key().public_numbers()
    return {
        "kty": "EC",
        "crv": "P-256",
        "use": "sig",
        "alg": "ES256",
        "kid": KEY_ID,
        "x": _b64url(nums.x.to_bytes(32, "big")),
        "y": _b64url(nums.y.to_bytes(32, "big")),
    }


def _hash_password(password: str, salt: str | None = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), 120_000)
    return f"{salt_hex}:{digest.hex()}"


def _verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, expected_hex = stored.split(":", 1)
    except ValueError:
        return False
    computed = _hash_password(password, salt_hex).split(":", 1)[1]
    return hmac.compare_digest(computed, expected_hex)


def _iso_now() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


class AuthStore:
    def __init__(self, private_key: ec.EllipticCurvePrivateKey) -> None:
        self.private_key = private_key
        self.public_key = private_key.public_key()
        self.users: dict[str, dict[str, Any]] = {}
        self.refresh_tokens: dict[str, str] = {}
        self._load()
        self._ensure_seed_user()

    def _load(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if USERS_FILE.exists():
            raw = json.loads(USERS_FILE.read_text(encoding="utf-8"))
            self.users = raw.get("users", {})
            self.refresh_tokens = raw.get("refresh_tokens", {})

    def _save(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        USERS_FILE.write_text(
            json.dumps({"users": self.users, "refresh_tokens": self.refresh_tokens}, indent=2),
            encoding="utf-8",
        )

    def _ensure_seed_user(self) -> None:
        email = DEFAULT_USER_EMAIL.strip().lower()
        if any(u["email"] == email for u in self.users.values()):
            return
        self.create_user(email=email, password=DEFAULT_USER_PASSWORD, display_name=DEFAULT_USER_NAME)

    def find_by_email(self, email: str) -> dict[str, Any] | None:
        target = email.strip().lower()
        for user in self.users.values():
            if user["email"] == target:
                return user
        return None

    def create_user(
        self, *, email: str, password: str, display_name: str | None = None
    ) -> dict[str, Any]:
        now = _iso_now()
        user_id = str(uuid.uuid4())
        clean_email = email.strip().lower()
        user = {
            "id": user_id,
            "email": clean_email,
            "password_hash": _hash_password(password),
            "display_name": display_name or clean_email.split("@")[0],
            "created_at": now,
            "updated_at": now,
        }
        self.users[user_id] = user
        self._save()
        return user

    def update_user(
        self, user_id: str, *, password: str | None = None, data: dict[str, Any] | None = None
    ) -> dict[str, Any] | None:
        user = self.users.get(user_id)
        if not user:
            return None
        if password:
            user["password_hash"] = _hash_password(password)
        if data and isinstance(data.get("display_name"), str):
            user["display_name"] = data["display_name"]
        user["updated_at"] = _iso_now()
        self._save()
        return user

    def user_payload(self, user: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": user["id"],
            "aud": "authenticated",
            "role": "authenticated",
            "email": user["email"],
            "email_confirmed_at": user["created_at"],
            "phone": "",
            "confirmed_at": user["created_at"],
            "last_sign_in_at": _iso_now(),
            "app_metadata": {"provider": "email", "providers": ["email"]},
            "user_metadata": {
                "display_name": user.get("display_name", ""),
                "email": user["email"],
                "email_verified": True,
                "phone_verified": False,
                "sub": user["id"],
            },
            "identities": [
                {
                    "identity_id": user["id"],
                    "id": user["id"],
                    "user_id": user["id"],
                    "identity_data": {"email": user["email"], "sub": user["id"]},
                    "provider": "email",
                    "created_at": user["created_at"],
                    "updated_at": user["updated_at"],
                }
            ],
            "created_at": user["created_at"],
            "updated_at": user["updated_at"],
            "is_anonymous": False,
        }

    def issue_session(self, user: dict[str, Any]) -> dict[str, Any]:
        now = int(time.time())
        exp = now + TOKEN_TTL_SECONDS
        session_id = str(uuid.uuid4())
        claims = {
            "iss": ISSUER,
            "sub": user["id"],
            "aud": "authenticated",
            "exp": exp,
            "iat": now,
            "email": user["email"],
            "phone": "",
            "app_metadata": {"provider": "email", "providers": ["email"]},
            "user_metadata": {
                "display_name": user.get("display_name", ""),
                "email": user["email"],
                "email_verified": True,
            },
            "role": "authenticated",
            "aal": "aal1",
            "amr": [{"method": "password", "timestamp": now}],
            "session_id": session_id,
            "is_anonymous": False,
        }
        access_token = jwt.encode(
            claims,
            self.private_key,
            algorithm="ES256",
            headers={"kid": KEY_ID},
        )
        refresh_token = secrets.token_urlsafe(32)
        self.refresh_tokens[refresh_token] = user["id"]
        self._save()
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "expires_in": TOKEN_TTL_SECONDS,
            "expires_at": exp,
            "refresh_token": refresh_token,
            "user": self.user_payload(user),
        }

    def verify_bearer(self, authorization: str | None) -> dict[str, Any] | None:
        if not authorization or not authorization.lower().startswith("bearer "):
            return None
        token = authorization.split(" ", 1)[1].strip()
        try:
            claims = jwt.decode(
                token,
                self.public_key,
                algorithms=["ES256"],
                audience="authenticated",
                issuer=ISSUER,
            )
        except jwt.PyJWTError:
            return None
        return self.users.get(str(claims.get("sub", "")))


def _auth_error(status: int, code: str, msg: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={"code": status, "error_code": code, "msg": msg, "message": msg},
    )


def build_auth_app(store: AuthStore, redis_store: LocalRedisStore) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        server = await asyncio.start_server(
            lambda r, w: _handle_redis_client(redis_store, r, w),
            REDIS_HOST,
            REDIS_PORT,
        )
        app.state.redis_server = server
        try:
            yield
        finally:
            server.close()
            await server.wait_closed()

    app = FastAPI(title="DeutschAI Local Dev Auth", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3001",
            "http://localhost:8081",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/auth/v1/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "name": "deutschai-local-auth"}

    @app.get("/auth/v1/settings")
    def settings() -> dict[str, Any]:
        return {
            "external": {"email": True, "google": False},
            "disable_signup": False,
            "mailer_autoconfirm": True,
        }

    @app.get("/auth/v1/.well-known/jwks.json")
    def jwks() -> dict[str, Any]:
        return {"keys": [_public_jwk(store.private_key)]}

    @app.post("/auth/v1/signup")
    async def signup(request: Request) -> JSONResponse:
        body = await request.json()
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        if not email or "@" not in email:
            return _auth_error(422, "validation_failed", "Enter a valid email address.")
        if len(password) < 8:
            return _auth_error(422, "weak_password", "Password should be at least 8 characters.")
        if store.find_by_email(email) is not None:
            return _auth_error(422, "user_already_exists", "User already registered")
        meta = body.get("data") if isinstance(body.get("data"), dict) else {}
        display_name = meta.get("display_name") if isinstance(meta.get("display_name"), str) else None
        user = store.create_user(email=email, password=password, display_name=display_name)
        return JSONResponse(status_code=200, content=store.issue_session(user))

    @app.post("/auth/v1/token")
    async def token(request: Request, grant_type: str = Query(default="password")) -> JSONResponse:
        body = await request.json()
        if grant_type == "password":
            email = str(body.get("email", "")).strip().lower()
            password = str(body.get("password", ""))
            user = store.find_by_email(email)
            if user is None or not _verify_password(password, user["password_hash"]):
                return _auth_error(400, "invalid_credentials", "Invalid login credentials")
            return JSONResponse(status_code=200, content=store.issue_session(user))
        if grant_type == "refresh_token":
            refresh = str(body.get("refresh_token", ""))
            user_id = store.refresh_tokens.pop(refresh, None)
            user = store.users.get(user_id) if user_id else None
            if user is None:
                return _auth_error(400, "invalid_grant", "Invalid Refresh Token")
            return JSONResponse(status_code=200, content=store.issue_session(user))
        return _auth_error(400, "unsupported_grant_type", f"Unsupported grant_type: {grant_type}")

    @app.get("/auth/v1/user")
    def get_user(authorization: str | None = Header(default=None)) -> JSONResponse:
        user = store.verify_bearer(authorization)
        if user is None:
            return _auth_error(401, "invalid_jwt", "Invalid or expired session")
        return JSONResponse(status_code=200, content=store.user_payload(user))

    @app.put("/auth/v1/user")
    async def update_user(
        request: Request, authorization: str | None = Header(default=None)
    ) -> JSONResponse:
        user = store.verify_bearer(authorization)
        if user is None:
            return _auth_error(401, "invalid_jwt", "Invalid or expired session")
        body = await request.json()
        password = body.get("password")
        if password is not None:
            if not isinstance(password, str) or len(password) < 8:
                return _auth_error(422, "weak_password", "Password should be at least 8 characters.")
            if _verify_password(password, user["password_hash"]):
                return _auth_error(422, "same_password", "New password should be different.")
        updated = store.update_user(
            user["id"],
            password=password if isinstance(password, str) else None,
            data=body.get("data") if isinstance(body.get("data"), dict) else None,
        )
        assert updated is not None
        return JSONResponse(status_code=200, content=store.user_payload(updated))

    @app.post("/auth/v1/logout")
    def logout(authorization: str | None = Header(default=None)) -> Response:
        user = store.verify_bearer(authorization)
        if user is not None:
            store.refresh_tokens = {
                k: v for k, v in store.refresh_tokens.items() if v != user["id"]
            }
            store._save()
        return Response(status_code=204)

    @app.post("/auth/v1/recover")
    async def recover() -> JSONResponse:
        return JSONResponse(status_code=200, content={})

    return app


def main() -> None:
    private_key = _load_or_create_key()
    auth_store = AuthStore(private_key)
    redis_store = LocalRedisStore()
    app = build_auth_app(auth_store, redis_store)
    print(f"DeutschAI local Auth (ES256) listening on http://{AUTH_HOST}:{AUTH_PORT}")
    print(f"DeutschAI local Redis listening on {REDIS_HOST}:{REDIS_PORT}")
    print(f"Seeded learner account: {DEFAULT_USER_EMAIL} ({DEFAULT_USER_NAME})")
    uvicorn.run(app, host=AUTH_HOST, port=AUTH_PORT, log_level="warning")


if __name__ == "__main__":
    main()
