"""Product analytics rules without a database (docs/ANALYTICS.md): the event schema can't
carry free text, the metrics dictionary matches the documentation, targets are judged the
right way round, and the weekly summary's wording."""

import re
from datetime import date
from pathlib import Path
from typing import Any

import pytest
from pydantic import TypeAdapter, ValidationError

from deutschai.modules.analytics.kpis import meets
from deutschai.modules.analytics.metrics import BY_KEY, METRICS
from deutschai.modules.analytics.taxonomy import EVENT_NAMES, RECORD_EVENTS, AnalyticsEvent
from deutschai.modules.engagement.weekly import MistakeTrend, WeeklySummaryOut, message
from deutschai.platform.config import Environment
from tests.conftest import PAYMENTS, make_settings

DOCS = Path(__file__).resolve().parents[3] / "docs" / "ANALYTICS.md"
SCHEMA = TypeAdapter(AnalyticsEvent).json_schema()


def _strings(node: Any, path: str = "") -> list[tuple[str, dict[str, Any]]]:
    """Every string-typed property in the event schema, with its path."""
    found = []
    if isinstance(node, dict):
        if node.get("type") == "string":
            found.append((path, node))
        for key, value in node.items():
            found += _strings(value, f"{path}/{key}")
    elif isinstance(node, list):
        for i, value in enumerate(node):
            found += _strings(value, f"{path}/{i}")
    return found


def test_no_event_property_can_carry_free_text() -> None:
    """PRD M11 acceptance: no analytics event can contain free text, audio or contact details.
    Every string is an enumerated value, a fixed name, a date-time or a short code."""
    strings = _strings(SCHEMA)
    assert strings
    for path, node in strings:
        allowed = (
            "enum" in node
            or "const" in node
            or node.get("format") == "date-time"
            or node.get("pattern") in (r"^[a-z0-9_]{2,40}$", r"^\d+\.\d+\.\d+$")
        )
        assert allowed, f"free text possible at {path}: {node}"
    # And nothing beyond the declared fields is accepted, at any level.
    for name, model in SCHEMA["$defs"].items():
        if model.get("type") == "object":
            assert model.get("additionalProperties") is False, name


def test_taxonomy_names_match_the_event_models() -> None:
    names = {
        d["properties"]["name"]["const"]
        for d in SCHEMA["$defs"].values()
        if "name" in d.get("properties", {})
    }
    assert names == set(EVENT_NAMES)
    assert not set(EVENT_NAMES) & set(RECORD_EVENTS)


@pytest.mark.parametrize(
    "event",
    [
        {"name": "feature_opened", "props": {"feature": "tutor", "x": 1}},
        {"name": "plan_chosen", "props": {"plan_code": "a b"}},
        {"name": "notification_opened", "props": {"kind": "x" * 41}},
    ],
)
def test_events_outside_the_schema_are_refused(event: dict[str, Any]) -> None:
    with pytest.raises(ValidationError):
        TypeAdapter(AnalyticsEvent).validate_python(
            {**event, "platform": "web", "occurred_at": "2026-12-05T10:00:00Z"}
        )


def test_every_metric_is_in_the_documented_dictionary() -> None:
    """PRD ANL-NFR-03: one documented definition per KPI."""
    keys = [m.key for m in METRICS]
    assert len(keys) == len(set(keys))
    text = DOCS.read_text(encoding="utf-8")
    section = text.split("## Metrics dictionary")[1].split("\n## ")[0]
    documented = set(re.findall(r"^\| `([a-z0-9_]+)` \|", section, re.M))
    assert documented == set(keys)
    for m in METRICS:
        if m.success is not None and m.stretch is not None:
            assert (m.stretch >= m.success) == (m.better == "higher"), m.key


def test_section_18_metrics_are_all_listed() -> None:
    prd = {
        "onboarding_completion",
        "activation",
        "d7_retention",
        "production_practice",
        "ai_report_rate",
        "ai_cost_ratio",
        "checkout_completion",
        "d30_retention",
        "free_to_paid",
        "refund_rate",
        "nps",
        "mock_calibration",
        "ready_pass_rate",
        "sponsors",
        "sponsor_cost_per_b1",
        "cac_payback",
    }
    assert prd <= set(BY_KEY)


@pytest.mark.parametrize(
    ("key", "value", "expected"),
    [
        ("d7_retention", 28.0, "stretch"),
        ("d7_retention", 20.0, "success"),
        ("d7_retention", 19.9, "below"),
        ("refund_rate", 2.0, "stretch"),
        ("refund_rate", 4.0, "success"),
        ("refund_rate", 6.0, "below"),
        ("weekly_actives", 50.0, None),
        ("d7_retention", None, None),
    ],
)
def test_targets_are_judged_in_the_right_direction(
    key: str, value: float | None, expected: str | None
) -> None:
    assert meets(BY_KEY[key], value) == expected


def test_shared_environments_need_a_minimum_group_of_five() -> None:
    shared = {
        "environment": Environment.STAGING,
        "supabase_jwt_secret": None,
        "ai_pseudonym_key": "k" * 32,
        "s3_access_key_id": "key",
        "media_signing_key": "m" * 32,
        **PAYMENTS,
    }
    with pytest.raises(ValidationError, match="ANALYTICS_MIN_GROUP"):
        make_settings(**shared, analytics_min_group=3)
    assert make_settings(**shared).analytics_min_group == 10


def _summary(**kw: Any) -> WeeklySummaryOut:
    base: dict[str, Any] = {
        "week_start": date(2026, 11, 23),
        "week_end": date(2026, 11, 29),
        "which": "last",
        "minutes": 95,
        "planned_minutes": 105,
        "days_goal_met": 4,
        "active_days": 5,
        "lessons_completed": 3,
        "texts_written": 1,
        "speaking_tasks": 1,
        "cards_reviewed": 40,
        "mocks_completed": 0,
        "streak": 5,
        "milestones": [],
        "mistakes": [MistakeTrend(category="case", count=6, previous=9)],
        "focus": "case",
        "exam_days_left": 40,
    }
    return WeeklySummaryOut(**(base | kw))


def test_weekly_message_states_facts_and_the_focus() -> None:
    title, body = message(_summary())
    assert title == "Your week in German"
    assert body == (
        "Last week: 95 minutes on 5 days, 3 lessons, 2 texts or spoken answers. Goal met on 4 "
        "of 7 days. This week: practise cases. 40 days to your exam."
    )
    title, body = message(_summary(active_days=0, minutes=0, focus=None, exam_days_left=None))
    assert title == "A new week to practise"
    assert "quiet" in body
    assert "blame" not in body
