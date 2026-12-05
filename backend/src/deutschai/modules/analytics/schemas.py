from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from deutschai.modules.analytics.taxonomy import AnalyticsEvent


class EventBatch(BaseModel):
    events: list[AnalyticsEvent] = Field(min_length=1, max_length=50)


class BatchResult(BaseModel):
    stored: int
    dropped: int  # older than 7 days
    consent: bool  # False: nothing is stored until the learner allows product events


class AnalyticsConsentIn(BaseModel):
    granted: bool


class AnalyticsConsentOut(BaseModel):
    granted: bool | None  # None: not asked yet
    version: int
    decided_at: datetime | None


class MetricDefinition(BaseModel):
    key: str
    name: str
    group: Literal["leading", "lagging", "health"]
    unit: Literal["percent", "per_1000", "rho", "count", "usd", "months", "score"]
    definition: str
    source: str
    success: float | None
    stretch: float | None
    better: Literal["higher", "lower"]
    from_product_data: bool


class MetricValue(BaseModel):
    key: str
    value: float | None
    numerator: float | None
    denominator: int | None
    # ok; no_data: nothing to measure yet; too_few: hidden, fewer learners than the minimum
    # group; outside: comes from outside the product (survey, CRM, finance).
    status: Literal["ok", "no_data", "too_few", "outside"]
    meets: Literal["stretch", "success", "below"] | None
    note: str | None = None


class FunnelStep(BaseModel):
    label: str
    learners: int | None  # None: hidden (fewer than the minimum group)


class CohortRow(BaseModel):
    week_start: date
    learners: int | None
    d1: float | None
    d7: float | None
    d30: float | None


class BetaCohortRow(BaseModel):
    """Learners who joined with a closed-beta invite of this cohort (docs/LAUNCH.md). Counts
    are hidden (None) when the cohort is smaller than the minimum group."""

    cohort: str
    joined: int | None
    onboarded: int | None
    active_7d: int | None
    producing_7d: int | None


class FeatureUse(BaseModel):
    feature: str
    learners: int | None


class EventCount(BaseModel):
    name: str
    events: int | None
    learners: int | None


class Dashboard(BaseModel):
    days: int
    period_start: date
    period_end: date
    min_group: int
    metrics: list[MetricValue]
    funnel: list[FunnelStep]
    cohorts: list[CohortRow]
    features: list[FeatureUse]
    events: list[EventCount]
    consent: dict[str, int | None]
    beta: list[BetaCohortRow]
