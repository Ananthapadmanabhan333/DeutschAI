import json
import uuid

import pytest
from fastapi.testclient import TestClient


def test_generates_request_id_when_missing(client: TestClient) -> None:
    response = client.get("/health/live")
    uuid.UUID(response.headers["x-request-id"])


def test_echoes_valid_inbound_request_id(client: TestClient) -> None:
    response = client.get("/health/live", headers={"X-Request-ID": "abc-123.DEF_4"})
    assert response.headers["x-request-id"] == "abc-123.DEF_4"


def test_replaces_malformed_inbound_request_id(client: TestClient) -> None:
    response = client.get("/health/live", headers={"X-Request-ID": "bad id<script>"})
    assert response.headers["x-request-id"] != "bad id<script>"
    uuid.UUID(response.headers["x-request-id"])


def test_logs_one_completed_event_with_the_request_id(
    client: TestClient, capsys: pytest.CaptureFixture[str]
) -> None:
    capsys.readouterr()
    client.get("/health/live", headers={"X-Request-ID": "trace-me"})
    events = [json.loads(line) for line in capsys.readouterr().out.splitlines() if line.strip()]
    completed = [e for e in events if e.get("event") == "request.completed"]
    assert len(completed) == 1
    assert completed[0]["request_id"] == "trace-me"
    assert completed[0]["status"] == 200
    assert completed[0]["path"] == "/health/live"
