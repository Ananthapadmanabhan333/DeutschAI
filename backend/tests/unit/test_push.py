"""Push delivery mode (docs/OFFLINE.md): off by default, "log" for local testing."""

import asyncio

import pytest

from deutschai.modules.engagement.push import LogPush, NoPush, PushMessage, push_sender
from deutschai.platform.config import Settings

MESSAGES = [
    PushMessage("token-1", "android", "3 words to review", "A few minutes.", "/review"),
    PushMessage("token-2", "ios", "3 words to review", "A few minutes.", "/review"),
]


def test_delivery_is_off_unless_configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DEUTSCHAI_PUSH_PROVIDER", raising=False)
    settings = Settings(_env_file=None)  # type: ignore[call-arg]
    assert settings.push_provider == "off"
    sender = push_sender(settings)
    assert isinstance(sender, NoPush)
    assert asyncio.run(sender.send(MESSAGES)) == 0


def test_log_mode_counts_messages_without_sending(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEUTSCHAI_PUSH_PROVIDER", "log")
    sender = push_sender(Settings(_env_file=None))  # type: ignore[call-arg]
    assert isinstance(sender, LogPush)
    assert asyncio.run(sender.send(MESSAGES)) == 2


def test_unknown_providers_are_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DEUTSCHAI_PUSH_PROVIDER", "fcm")
    with pytest.raises(ValueError, match="push_provider"):
        Settings(_env_file=None)  # type: ignore[call-arg]
