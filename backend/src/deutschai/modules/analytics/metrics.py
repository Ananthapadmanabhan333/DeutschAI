"""The metrics dictionary (PRD ANL-NFR-03): one definition per launch KPI, used by the
dashboards and documented in docs/ANALYTICS.md (a test keeps the two in step).

Targets are the PRD's section 18 hypotheses and must be re-based after Phase 0.
"""

from dataclasses import dataclass
from typing import Literal

Unit = Literal["percent", "per_1000", "rho", "count", "usd", "months", "score"]
Group = Literal["leading", "lagging", "health"]


@dataclass(frozen=True)
class Metric:
    key: str
    name: str
    group: Group
    unit: Unit
    definition: str
    source: str
    success: float | None = None
    stretch: float | None = None
    better: Literal["higher", "lower"] = "higher"
    # False: needs data DeutschAI's product doesn't hold (surveys, CRM, finance).
    from_product_data: bool = True


METRICS: tuple[Metric, ...] = (
    Metric(
        "onboarding_completion",
        "Onboarding completion",
        "leading",
        "percent",
        "Learners who signed up in the period and finished onboarding (saved their goal, level "
        "and plan), out of all who signed up.",
        "identity.users, identity.learner_profiles",
        70,
        80,
    ),
    Metric(
        "activation",
        "Activation",
        "leading",
        "percent",
        "Learners who completed at least 3 lessons and at least 1 speaking task or written text "
        "in their first 7 days (sign-up day and the 6 after), out of learners whose first 7 "
        "days ended in the period.",
        "learning.lesson_progress, writing.submissions, speech.attempts",
        35,
        45,
    ),
    Metric(
        "d1_retention",
        "D1 retention",
        "health",
        "percent",
        "Learners active on the day after sign-up, out of learners whose day 1 fell in the period.",
        "activity in learning, tutor, writing, speech, exams and practice",
    ),
    Metric(
        "d7_retention",
        "D7 retention",
        "leading",
        "percent",
        "Learners active on day 7 after sign-up (sign-up day is day 0), out of learners whose "
        "day 7 fell in the period. Active: any lesson, exercise, review, tutor "
        "message, text, recording, mock exam or practice answer that day (India time).",
        "activity in learning, tutor, writing, speech, exams and practice",
        20,
        28,
    ),
    Metric(
        "production_practice",
        "Production practice",
        "leading",
        "percent",
        "Weekly actives (active in the last 7 days) who answered at least one speaking task or "
        "submitted at least one text in those 7 days.",
        "writing.submissions, speech.attempts (kind task)",
        70,
        80,
    ),
    Metric(
        "ai_report_rate",
        "AI report rate",
        "leading",
        "per_1000",
        "Reports on AI answers confirmed as real problems (closed as Fixed) per 1,000 AI "
        "answers in the period.",
        "quality.reports, ai.calls",
        5,
        2,
        "lower",
    ),
    Metric(
        "ai_cost_ratio",
        "AI cost ratio",
        "leading",
        "percent",
        "Estimated AI cost of the learners who paid in the period, out of their net revenue "
        "(GST taken out, refunds subtracted). Costs are estimates in USD converted at "
        "DEUTSCHAI_ANALYTICS_USD_INR.",
        "ai.calls, billing.payments",
        30,
        20,
        "lower",
    ),
    Metric(
        "checkout_completion",
        "Checkout completion",
        "leading",
        "percent",
        "Web checkouts paid, out of checkouts started in the period.",
        "billing.checkouts",
        60,
        70,
    ),
    Metric(
        "d30_retention",
        "D30 retention",
        "lagging",
        "percent",
        "Learners active on day 30 after sign-up, out of learners whose day 30 fell in the period.",
        "activity in learning, tutor, writing, speech, exams and practice",
        8,
        12,
    ),
    Metric(
        "free_to_paid",
        "Free-to-paid conversion",
        "lagging",
        "percent",
        "Learners with a paid plan now (any channel; plans given by support don't count), out "
        "of monthly actives (active in the last 30 days).",
        "billing.subscriptions, activity",
        4,
        6,
    ),
    Metric(
        "refund_rate",
        "Refund rate",
        "lagging",
        "percent",
        "Refunds completed in the period, out of payments taken in the period (by count).",
        "billing.refunds, billing.payments",
        5,
        3,
        "lower",
    ),
    Metric(
        "mock_calibration",
        "Mock-to-real calibration",
        "lagging",
        "rho",
        "Spearman rho between the final mock module score and the reported real score, from the "
        "latest calibration run; the lowest module is shown.",
        "exams.calibrations",
        0.7,
        0.8,
    ),
    Metric(
        "ready_pass_rate",
        "Ready-learner pass rate",
        "lagging",
        "percent",
        "Reported passes among learners rated ready for that module. Needs the readiness rating "
        "kept at exam time, which isn't stored yet.",
        "exams (not stored yet)",
        80,
        90,
        from_product_data=False,
    ),
    Metric(
        "nps",
        "NPS",
        "lagging",
        "score",
        "Net Promoter Score of paying learners, quarterly survey.",
        "survey",
        40,
        55,
        from_product_data=False,
    ),
    Metric(
        "sponsors",
        "Paying sponsors",
        "lagging",
        "count",
        "Paying B2B sponsors.",
        "CRM, sponsor portal (not built)",
        2,
        5,
        from_product_data=False,
    ),
    Metric(
        "sponsor_cost_per_b1",
        "Sponsor cost per B1-ready learner",
        "lagging",
        "percent",
        "Sponsor spend per learner reaching B1 practice-ready, compared with ₹85,500.",
        "sponsor portal and finance (not built)",
        from_product_data=False,
    ),
    Metric(
        "cac_payback",
        "CAC payback",
        "lagging",
        "months",
        "Months of gross margin to recover acquisition cost.",
        "finance",
        3,
        2,
        "lower",
        from_product_data=False,
    ),
    Metric(
        "weekly_actives",
        "Weekly active learners",
        "health",
        "count",
        "Learners active in the last 7 days.",
        "activity",
    ),
    Metric(
        "monthly_actives",
        "Monthly active learners",
        "health",
        "count",
        "Learners active in the last 30 days.",
        "activity",
    ),
    Metric(
        "ai_cost_per_active",
        "AI cost per monthly active",
        "health",
        "usd",
        "Estimated AI cost in the last 30 days divided by monthly actives.",
        "ai.calls, activity",
    ),
)

BY_KEY = {m.key: m for m in METRICS}
