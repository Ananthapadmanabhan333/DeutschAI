# DeutschAI backend

FastAPI modular monolith (see [docs/SYSTEM_ARCHITECTURE.md](../docs/SYSTEM_ARCHITECTURE.md), section 3). Python 3.13, managed with [uv](https://docs.astral.sh/uv/).

## Layout

```
backend/
├── src/deutschai/
│   ├── main.py              App factory: create_app(settings) wires middleware, errors, routers
│   ├── export_openapi.py    Prints the OpenAPI schema without connecting to anything
│   ├── platform/            Shared kernel
│   │   ├── config.py        Settings from DEUTSCHAI_* environment variables (validated)
│   │   ├── logging.py       structlog JSON pipeline, stdlib routing, redaction
│   │   ├── request_context.py  X-Request-ID middleware and access log
│   │   ├── errors.py        AppError and RFC 9457 problem+json handlers
│   │   ├── db.py            Async SQLAlchemy engine/sessions, pooler-safe options
│   │   ├── redis.py         Redis client
│   │   ├── auth.py          Supabase JWT verification (JWKS / HS256 local) and Principal
│   │   ├── health.py        /health/live, /health/ready, /v1/auth/whoami
│   │   └── models.py        Declarative Base with naming conventions
│   └── modules/             Feature modules go here (none yet)
├── alembic/                 Async migrations (Alembic owns application schemas only)
├── tests/unit/              Fast tests, no external services
├── tests/integration/       Real Postgres and Redis (marked "integration")
└── Dockerfile               dev and runtime targets
```

## Commands (run inside `backend/`)

| Task | Command |
|---|---|
| Install | `uv sync` |
| Run the API | `uv run uvicorn --factory deutschai.main:create_app --reload` |
| Unit tests | `uv run pytest -m "not integration"` |
| Integration tests | `uv run --env-file .env pytest -m integration` |
| Coverage | `uv run pytest --cov` |
| Lint and format | `uv run ruff check .` · `uv run ruff format .` |
| Types | `uv run mypy` |
| Migrate | `uv run alembic upgrade head` |
| New migration | `uv run alembic revision -m "short description"` (add `--autogenerate` once models exist) |
| Show SQL without a database | `uv run alembic upgrade head --sql` |

## Conventions

- **One module per bounded context** under `modules/`, each owning a Postgres schema and exposing only a public service interface (ADR-001).
- Every new table is passed through `platform.harden_table('<schema>.<table>')` in its migration, which enables deny-all Row-Level Security (ADR-004).
- Raise `AppError(status=..., code=..., title=...)` for expected failures; codes are stable and documented in the API.
- Log with `get_logger(__name__).info("event.name", key=value)`; never log secrets or personal data.
