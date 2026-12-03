from fastapi import FastAPI, Query
from fastapi.testclient import TestClient

from deutschai.main import create_app
from deutschai.platform.errors import PROBLEM_JSON, AppError
from tests.conftest import make_settings


def _app_with_test_routes() -> FastAPI:
    app = create_app(make_settings())

    @app.get("/_test/boom")
    async def boom() -> None:
        raise RuntimeError("unexpected")

    @app.get("/_test/app-error")
    async def app_error() -> None:
        raise AppError(status=402, code="allowance_exhausted", title="Allowance used up")

    @app.get("/_test/validate")
    async def validate(n: int = Query(ge=1)) -> dict[str, int]:
        return {"n": n}

    return app


def test_not_found_is_problem_json(client: TestClient) -> None:
    response = client.get("/does-not-exist", headers={"X-Request-ID": "r-1"})
    assert response.status_code == 404
    assert response.headers["content-type"].startswith(PROBLEM_JSON)
    body = response.json()
    assert body["code"] == "not_found"
    assert body["correlation_id"] == "r-1"


def test_validation_error_lists_fields() -> None:
    with TestClient(_app_with_test_routes()) as client:
        response = client.get("/_test/validate?n=0")
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "validation_failed"
    assert body["errors"][0]["loc"] == ["query", "n"]


def test_app_error_keeps_its_code() -> None:
    with TestClient(_app_with_test_routes()) as client:
        response = client.get("/_test/app-error")
    assert response.status_code == 402
    assert response.json()["code"] == "allowance_exhausted"


def test_unhandled_exception_hides_internals() -> None:
    with TestClient(_app_with_test_routes(), raise_server_exceptions=False) as client:
        response = client.get("/_test/boom")
    assert response.status_code == 500
    body = response.json()
    assert body["code"] == "internal_error"
    assert "unexpected" not in response.text
