import json

import pytest

from deutschai.platform.logging import REDACTED, configure_logging, get_logger, redact_sensitive


def test_json_log_lines_carry_service_environment_and_level(
    capsys: pytest.CaptureFixture[str],
) -> None:
    configure_logging(service="svc-test", environment="test", level="INFO", fmt="json")
    get_logger("unit").info("something.happened", lesson_id="abc")
    line = capsys.readouterr().out.strip().splitlines()[-1]
    record = json.loads(line)
    assert record["event"] == "something.happened"
    assert record["service"] == "svc-test"
    assert record["environment"] == "test"
    assert record["level"] == "info"
    assert record["lesson_id"] == "abc"
    assert "timestamp" in record


def test_standard_library_loggers_use_the_same_format(capsys: pytest.CaptureFixture[str]) -> None:
    import logging

    configure_logging(service="svc-test", environment="test", level="INFO", fmt="json")
    logging.getLogger("uvicorn.error").info("uvicorn says hello")
    record = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert record["event"] == "uvicorn says hello"
    assert record["service"] == "svc-test"


def test_sensitive_values_are_redacted_at_any_depth() -> None:
    event = {
        "event": "x",
        "Authorization": "Bearer abc",
        "payload": {"email": "a@b.c", "nested": [{"token": "t"}], "keep": 1},
    }
    out = redact_sensitive(None, "info", event)
    assert out["Authorization"] == REDACTED
    assert out["payload"]["email"] == REDACTED
    assert out["payload"]["nested"][0]["token"] == REDACTED
    assert out["payload"]["keep"] == 1
