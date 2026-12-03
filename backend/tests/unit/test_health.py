from fastapi.testclient import TestClient


def test_live_does_not_depend_on_services(client: TestClient) -> None:
    response = client.get("/health/live")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_reports_unreachable_dependencies(client: TestClient) -> None:
    response = client.get("/health/ready")
    assert response.status_code == 503
    assert response.json() == {
        "status": "unavailable",
        "checks": {"postgres": "unavailable", "redis": "unavailable"},
    }


def test_openapi_schema_lists_platform_routes(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]
    assert {"/health/live", "/health/ready", "/v1/auth/whoami"} <= set(paths)
