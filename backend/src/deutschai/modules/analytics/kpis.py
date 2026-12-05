"""The launch-KPI dashboards (PRD ANL-FR-07, section 18; docs/ANALYTICS.md).

Figures come from records each module keeps anyway, read through their public interfaces
(ADR-001), plus the opt-in product events. Learners only: staff accounts are left out. Days
are India-time calendar days (``billing_timezone``). Any figure resting on fewer learners than
``analytics_min_group`` is withheld, so no one can be singled out.
"""

import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import distinct, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.ai import public as ai
from deutschai.modules.analytics.metrics import BY_KEY, METRICS, Metric
from deutschai.modules.analytics.models import Consent, Event
from deutschai.modules.analytics.schemas import (
    BetaCohortRow,
    CohortRow,
    Dashboard,
    EventCount,
    FeatureUse,
    FunnelStep,
    MetricValue,
)
from deutschai.modules.analytics.taxonomy import EVENT_NAMES
from deutschai.modules.billing import public as billing
from deutschai.modules.exams import public as exams
from deutschai.modules.identity import public as identity
from deutschai.modules.insights import public as insights
from deutschai.modules.learning import public as learning
from deutschai.modules.quality import public as quality
from deutschai.modules.speech import public as speech
from deutschai.modules.tutor import public as tutor
from deutschai.modules.writing import public as writing
from deutschai.platform.activity import UserDays
from deutschai.platform.config import Settings

RETENTION_DAYS = (1, 7, 30)


@dataclass
class Activity:
    by_feature: dict[str, UserDays]
    production: UserDays

    def all(self) -> UserDays:
        out: UserDays = set()
        for days in self.by_feature.values():
            out |= days
        return out


def meets(metric: Metric, value: float | None) -> str | None:
    """Where a value stands against the PRD targets: stretch, success or below."""
    if value is None or metric.success is None:
        return None
    higher = metric.better == "higher"

    def reached(target: float) -> bool:
        return value >= target if higher else value <= target

    if metric.stretch is not None and reached(metric.stretch):
        return "stretch"
    return "success" if reached(metric.success) else "below"


class Kpis:
    def __init__(
        self, session: AsyncSession, settings: Settings, days: int, now: datetime | None = None
    ) -> None:
        self.session = session
        self.settings = settings
        self.days = days
        self.now = now or datetime.now(UTC)
        self.tz = ZoneInfo(settings.billing_timezone)
        self.today = self.now.astimezone(self.tz).date()
        self.start = self.today - timedelta(days=days - 1)  # first local day of the period
        self.min_group = settings.analytics_min_group

    def at(self, day: date) -> datetime:
        """Local midnight of a day, as an instant."""
        return datetime.combine(day, time(0), self.tz).astimezone(UTC)

    def local(self, when: datetime) -> date:
        return when.astimezone(self.tz).date()

    def rate(self, key: str, numerator: int, denominator: int, scale: float = 100.0) -> MetricValue:
        metric = BY_KEY[key]
        if denominator == 0:
            return self._value(metric, None, numerator, denominator, "no_data")
        if denominator < self.min_group:
            return self._value(metric, None, None, denominator, "too_few")
        value = round(numerator * scale / denominator, 2)
        return self._value(metric, value, numerator, denominator, "ok")

    def _value(
        self,
        metric: Metric,
        value: float | None,
        numerator: float | None,
        denominator: int | None,
        status: str,
        note: str | None = None,
    ) -> MetricValue:
        return MetricValue(
            key=metric.key,
            value=value,
            numerator=numerator,
            denominator=denominator,
            status=status,  # type: ignore[arg-type]
            meets=meets(metric, value),  # type: ignore[arg-type]
            note=note,
        )

    # --- data ---------------------------------------------------------------------------

    async def activity(self, since: datetime) -> Activity:
        tz = self.settings.billing_timezone
        s = self.session
        writing_days = await writing.active_user_days(s, tz, since)
        return Activity(
            by_feature={
                "lessons and review": await learning.active_user_days(s, tz, since),
                "AI tutor": await tutor.active_user_days(s, tz, since),
                "writing": writing_days,
                "speaking": await speech.active_user_days(s, tz, since),
                "mock exams": await exams.active_user_days(s, tz, since),
                "practice": await insights.active_user_days(s, tz, since),
            },
            production=writing_days | await speech.speaking_task_days(s, tz, since),
        )

    # --- the dashboard ------------------------------------------------------------------

    async def dashboard(self) -> Dashboard:
        earliest = self.start - timedelta(days=max(RETENTION_DAYS))
        signups = await identity.learner_signups(self.session, self.at(earliest))
        staff = await identity.staff_user_ids(self.session)
        activity = await self.activity(self.at(earliest))
        active = {(u, d) for u, d in activity.all() if u not in staff}
        production = {(u, d) for u, d in activity.production if u not in staff}
        signed_day = {s.user_id: self.local(s.signed_up_at) for s in signups}

        values: dict[str, MetricValue] = {}
        in_period = [s for s in signups if self.local(s.signed_up_at) >= self.start]
        values["onboarding_completion"] = self.rate(
            "onboarding_completion",
            sum(1 for s in in_period if s.onboarded_at is not None),
            len(in_period),
        )
        for n in RETENTION_DAYS:
            cohort = [
                u
                for u, d in signed_day.items()
                if self.start <= d + timedelta(days=n) <= self.today
            ]
            kept = sum(1 for u in cohort if (u, signed_day[u] + timedelta(days=n)) in active)
            values[f"d{n}_retention"] = self.rate(f"d{n}_retention", kept, len(cohort))
        values["activation"] = await self._activation(signed_day, production)

        week = {u for u, d in active if d > self.today - timedelta(days=7)}
        month = {u for u, d in active if d > self.today - timedelta(days=30)}
        producers = {u for u, d in production if d > self.today - timedelta(days=7)}
        values["production_practice"] = self.rate(
            "production_practice", len(week & producers), len(week)
        )
        values["weekly_actives"] = self._count("weekly_actives", len(week))
        values["monthly_actives"] = self._count("monthly_actives", len(month))

        period_from, period_to = self.at(self.start), self.now
        facts = await billing.billing_facts(self.session, period_from, period_to)
        values["checkout_completion"] = self.rate(
            "checkout_completion", facts.checkouts_paid, facts.checkouts_started
        )
        values["refund_rate"] = self.rate("refund_rate", facts.refunds, facts.purchases)
        paying = (await billing.paying_user_ids(self.session, self.now)) - staff
        values["free_to_paid"] = self.rate("free_to_paid", len(paying & month), len(month))

        reports = await quality.reports_between(self.session, period_from, period_to)
        outputs = await ai.ai_outputs(self.session, period_from, period_to)
        values["ai_report_rate"] = self.rate(
            "ai_report_rate", reports.get("fixed", 0), outputs, scale=1000.0
        )
        cost = await ai.ai_cost_by_user(self.session, period_from, period_to)
        values["ai_cost_ratio"] = self._cost_ratio(facts, cost)
        month_cost = await ai.ai_cost_by_user(
            self.session, self.at(self.today - timedelta(days=29)), self.now
        )
        values["ai_cost_per_active"] = self._per_active(month_cost, month)
        values["mock_calibration"] = await self._calibration()
        for metric in METRICS:
            if not metric.from_product_data:
                values[metric.key] = self._value(
                    metric, None, None, None, "outside", f"Comes from: {metric.source}."
                )

        return Dashboard(
            days=self.days,
            period_start=self.start,
            period_end=self.today,
            min_group=self.min_group,
            metrics=[values[m.key] for m in METRICS],
            funnel=self._funnel(in_period, signed_day, active, production, paying),
            cohorts=self._cohorts(signups, active),
            features=self._features(activity, staff),
            events=await self._events(period_from),
            consent=await self._consent(),
            beta=await self._beta(active, production),
        )

    async def _beta(self, active: UserDays, production: UserDays) -> list[BetaCohortRow]:
        cohorts = await identity.invite_cohorts(self.session)
        if not cohorts:
            return []
        onboarded = {
            s.user_id
            for s in await identity.learner_signups(self.session, datetime(2000, 1, 1, tzinfo=UTC))
            if s.onboarded_at is not None
        }
        week_start = self.today - timedelta(days=7)
        week = {u for u, d in active if d > week_start}
        producing = {u for u, d in production if d > week_start}
        members: dict[str, set[uuid.UUID]] = defaultdict(set)
        for user, cohort in cohorts.items():
            members[cohort].add(user)
        rows = []
        for cohort in sorted(members):
            users = members[cohort]
            if len(users) < self.min_group:
                rows.append(
                    BetaCohortRow(
                        cohort=cohort,
                        joined=None,
                        onboarded=None,
                        active_7d=None,
                        producing_7d=None,
                    )
                )
                continue
            rows.append(
                BetaCohortRow(
                    cohort=cohort,
                    joined=len(users),
                    onboarded=len(users & onboarded),
                    active_7d=len(users & week),
                    producing_7d=len(users & producing),
                )
            )
        return rows

    def _count(self, key: str, n: int) -> MetricValue:
        metric = BY_KEY[key]
        if 0 < n < self.min_group:
            return self._value(metric, None, None, None, "too_few")
        return self._value(metric, float(n), None, None, "ok")

    async def _activation(
        self, signed_day: dict[uuid.UUID, date], production: UserDays
    ) -> MetricValue:
        cohort = {
            u for u, d in signed_day.items() if self.start <= d + timedelta(days=6) < self.today
        }
        lessons: dict[uuid.UUID, int] = defaultdict(int)
        earliest = min(signed_day.values(), default=self.today)
        for user, when in await learning.lesson_completions(self.session, self.at(earliest)):
            if user in cohort and self.local(when) <= signed_day[user] + timedelta(days=6):
                lessons[user] += 1
        produced = {
            u for u, d in production if u in cohort and d <= signed_day[u] + timedelta(days=6)
        }
        activated = sum(1 for u in cohort if lessons[u] >= 3 and u in produced)
        return self.rate("activation", activated, len(cohort))

    def _cost_ratio(self, facts: billing.BillingFacts, cost: dict[uuid.UUID, float]) -> MetricValue:
        metric = BY_KEY["ai_cost_ratio"]
        payers: set[uuid.UUID] = set()
        for users in facts.payers_by_plan.values():
            payers |= users
        revenue_inr = sum(facts.net_revenue_by_plan.values()) / 100
        if not payers or revenue_inr <= 0:
            return self._value(metric, None, None, None, "no_data")
        if len(payers) < self.min_group:
            return self._value(metric, None, None, len(payers), "too_few")
        cost_inr = sum(cost.get(u, 0.0) for u in payers) * self.settings.analytics_usd_inr
        value = round(cost_inr * 100 / revenue_inr, 2)
        return self._value(metric, value, round(cost_inr, 2), round(revenue_inr), "ok")

    def _per_active(self, cost: dict[uuid.UUID, float], month: set[uuid.UUID]) -> MetricValue:
        metric = BY_KEY["ai_cost_per_active"]
        if not month:
            return self._value(metric, None, None, 0, "no_data")
        if len(month) < self.min_group:
            return self._value(metric, None, None, len(month), "too_few")
        total = sum(c for u, c in cost.items() if u in month)
        return self._value(metric, round(total / len(month), 4), round(total, 4), len(month), "ok")

    async def _calibration(self) -> MetricValue:
        metric = BY_KEY["mock_calibration"]
        rows = [c for c in await exams.latest_calibration(self.session) if c.rho is not None]
        if not rows:
            return self._value(metric, None, None, None, "no_data", "No calibration run yet.")
        lowest = min(rows, key=lambda c: c.rho or 0.0)
        return self._value(
            metric,
            round(lowest.rho or 0.0, 3),
            None,
            lowest.matched,
            "ok",
            f"Lowest module: {lowest.blueprint_id} {lowest.module_key}.",
        )

    def _hide(self, n: int) -> int | None:
        return None if 0 < n < self.min_group else n

    def _funnel(
        self,
        in_period: list[identity.Signup],
        signed_day: dict[uuid.UUID, date],
        active: UserDays,
        production: UserDays,
        paying: set[uuid.UUID],
    ) -> list[FunnelStep]:
        users = {s.user_id for s in in_period}
        onboarded = {s.user_id for s in in_period if s.onboarded_at is not None}
        came_back = {u for u, d in active if u in users and d > signed_day[u]}
        produced = {u for u, _ in production if u in users}
        steps = [
            ("Signed up", users),
            ("Finished onboarding", onboarded),
            ("Came back on a later day", came_back),
            ("Spoke or wrote", produced),
            ("Paid", users & paying),
        ]
        return [FunnelStep(label=label, learners=self._hide(len(group))) for label, group in steps]

    def _cohorts(self, signups: list[identity.Signup], active: UserDays) -> list[CohortRow]:
        weeks: dict[date, list[uuid.UUID]] = defaultdict(list)
        days: dict[uuid.UUID, date] = {}
        for s in signups:
            day = self.local(s.signed_up_at)
            days[s.user_id] = day
            weeks[day - timedelta(days=day.weekday())].append(s.user_id)
        rows = []
        for start in sorted(weeks, reverse=True)[:8]:
            members = weeks[start]
            rates: dict[int, float | None] = {}
            for n in RETENTION_DAYS:
                reached = [u for u in members if days[u] + timedelta(days=n) <= self.today]
                if len(reached) < self.min_group or not reached:
                    rates[n] = None
                    continue
                kept = sum(1 for u in reached if (u, days[u] + timedelta(days=n)) in active)
                rates[n] = round(kept * 100 / len(reached), 1)
            rows.append(
                CohortRow(
                    week_start=start,
                    learners=self._hide(len(members)),
                    d1=rates[1],
                    d7=rates[7],
                    d30=rates[30],
                )
            )
        return rows

    def _features(self, activity: Activity, staff: set[uuid.UUID]) -> list[FeatureUse]:
        out = []
        for feature, user_days in activity.by_feature.items():
            users = {u for u, d in user_days if d >= self.start and u not in staff}
            out.append(FeatureUse(feature=feature, learners=self._hide(len(users))))
        return out

    async def _events(self, since: datetime) -> list[EventCount]:
        rows = await self.session.execute(
            select(Event.name, func.count(), func.count(distinct(Event.subject_id)))
            .where(Event.occurred_at >= since)
            .group_by(Event.name)
        )
        found = {r[0]: (int(r[1]), int(r[2])) for r in rows.all()}
        out = []
        for name in EVENT_NAMES:
            total, people = found.get(name, (0, 0))
            hidden = 0 < people < self.min_group
            out.append(
                EventCount(
                    name=name,
                    events=None if hidden else total,
                    learners=None if hidden else people,
                )
            )
        return out

    async def _consent(self) -> dict[str, int | None]:
        rows = await self.session.execute(
            select(Consent.granted, func.count()).group_by(Consent.granted)
        )
        counts = {bool(g): int(n) for g, n in rows.all()}
        return {
            "granted": self._hide(counts.get(True, 0)),
            "declined": self._hide(counts.get(False, 0)),
        }
