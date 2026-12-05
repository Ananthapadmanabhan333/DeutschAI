"""Error tracking stays off without a DSN and never sends what learners wrote (docs/LAUNCH.md)."""

from collections.abc import Iterator
from typing import Any

import pytest
import sentry_sdk
from sentry_sdk.envelope import Envelope
from sentry_sdk.transport import Transport

from deutschai.platform.error_tracking import init_error_tracking, scrub
from tests.conftest import make_settings


class Captured(Transport):
    def __init__(self, options: Any = None) -> None:
        super().__init__(options)
        self.events: list[dict[str, Any]] = []

    def capture_envelope(self, envelope: Envelope) -> None:
        for item in envelope.items:
            if item.type == "event" and item.payload.json is not None:
                self.events.append(item.payload.json)


@pytest.fixture
def transport(monkeypatch: pytest.MonkeyPatch) -> Iterator[Captured]:
    captured = Captured()
    real_init = sentry_sdk.init

    def init(*args: Any, **kwargs: Any) -> Any:
        return real_init(*args, transport=captured, **kwargs)

    monkeypatch.setattr(sentry_sdk, "init", init)
    yield captured
    real_init()  # no DSN: switches the SDK off again for other tests


def test_off_without_a_dsn() -> None:
    assert init_error_tracking(make_settings(), "api") is False


def test_reports_are_scrubbed_before_sending(transport: Captured) -> None:
    settings = make_settings(sentry_dsn="https://public@errors.example.invalid/1")
    assert init_error_tracking(settings, "api") is True
    collected = sentry_sdk.get_client().options["data_collection"]
    assert collected["user_info"] is False
    assert collected["http_bodies"] == []
    assert collected["stack_frame_variables"] is False
    sentry_sdk.capture_event(
        {
            "message": "boom",
            "level": "error",
            "request": {
                "url": "https://api.example.test/v1/writing/submissions?token=abc",
                "method": "POST",
                "data": {"text": "Ich heiße Priya und wohne in Kochi."},
                "query_string": "token=abc",
                "cookies": {"sb": "session"},
                "headers": {"Authorization": "Bearer secret", "User-Agent": "test"},
            },
            "user": {"id": "learner", "email": "someone@example.test"},
        }
    )
    sentry_sdk.flush()
    assert len(transport.events) == 1
    event = transport.events[0]
    request = event["request"]
    assert "data" not in request
    assert "query_string" not in request
    assert "cookies" not in request
    assert request["url"] == "https://api.example.test/v1/writing/submissions"
    assert request["headers"] == {"User-Agent": "test"}
    assert "user" not in event
    assert event["tags"]["component"] == "api"
    assert event["environment"] == settings.environment.value


def test_scrub_leaves_events_without_a_request_alone() -> None:
    assert scrub({"message": "x"}) == {"message": "x"}
