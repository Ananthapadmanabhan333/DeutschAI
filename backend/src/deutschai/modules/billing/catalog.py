"""The plan catalogue (PRD SUB-FR-01 to 05): what each plan costs and allows.

Plans live in ``billing.plans`` and are edited in the admin console, not here. ``SEED_PLANS``
is the indicative catalogue from the PRD's research hypotheses (SUB-FR-02, 03 and 05). Every
seeded price is unapproved (``price_approved`` false) until finance approves it through the
two-person price change, and production refuses checkout for unapproved prices.
"""

import uuid
from dataclasses import dataclass
from typing import Any, Literal

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.models import Plan, PlanKind

Period = Literal["day", "week", "month", "lifetime"]


@dataclass(frozen=True)
class UsageKind:
    key: str
    label: str  # plural, for meters: "AI tutor messages"
    unit: str  # one of them, in a sentence: "writing correction"
    display_divisor: int = 1  # voice is metered in seconds and shown in minutes


USAGE_KINDS: dict[str, UsageKind] = {
    k.key: k
    for k in (
        UsageKind("tutor_message", "AI tutor messages", "AI tutor message"),
        UsageKind("writing_correction", "Writing corrections", "writing correction"),
        UsageKind("speaking_task", "Speaking tasks with feedback", "speaking task"),
        UsageKind("voice_seconds", "Voice minutes", "voice minute", 60),
        UsageKind("mock_section", "Mock exam sections", "mock exam section"),
        UsageKind("mock_oral", "Mock oral exams with an examiner", "mock oral exam"),
    )
}
PERIODS: tuple[Period, ...] = ("day", "week", "month", "lifetime")


def _paid_allowances() -> dict[str, Any]:
    return {
        "voice_seconds": {"limit": 3600, "per": "month"},
        "writing_correction": {"limit": 30, "per": "month"},
        "mock_oral": {"limit": 0, "per": "lifetime"},
    }


_PAID_FEATURES = [
    "Every lesson from A1 to C1",
    "Unlimited AI tutor chat and role plays",
    "30 writing corrections a month",
    "60 voice minutes a month for speaking and voice chat",
    "Full mock exams for your exam",
]

SEED_PLANS: list[dict[str, Any]] = [
    {
        "code": "free",
        "name": "Free",
        "summary": "Start learning and see how DeutschAI works.",
        "kind": PlanKind.FREE,
        "price_minor": 0,
        "refund_days": 0,
        "allowances": {
            "tutor_message": {"limit": 10, "per": "day"},
            "writing_correction": {"limit": 1, "per": "week"},
            "speaking_task": {"limit": 1, "per": "week"},
            "voice_seconds": {"limit": 600, "per": "month"},
            "mock_section": {"limit": 1, "per": "lifetime", "by_scope": True},
            "mock_oral": {"limit": 0, "per": "lifetime"},
        },
        "credits": {},
        "features": [
            "Placement test",
            "Daily vocabulary review and the grammar reference",
            "10 AI tutor messages a day",
            "1 writing correction and 1 speaking task a week",
            "1 sample mock section for each exam",
        ],
        "sort": 0,
    },
    {
        "code": "exam_prep_monthly",
        "name": "Exam Prep Monthly",
        "summary": "Everything, billed every month. Cancel any time.",
        "kind": PlanKind.SUBSCRIPTION,
        "period_months": 1,
        "price_minor": 69_900,
        "refund_days": 0,
        "allowances": _paid_allowances(),
        "credits": {},
        "features": _PAID_FEATURES,
        "store_product_ids": {"google_play": "exam_prep_monthly"},
        "sort": 10,
    },
    {
        "code": "exam_prep_annual",
        "name": "Exam Prep Annual",
        "summary": "Everything for a year, for the price of about seven months.",
        "kind": PlanKind.SUBSCRIPTION,
        "period_months": 12,
        "price_minor": 499_900,
        "refund_days": 7,
        "allowances": _paid_allowances(),
        "credits": {},
        "features": _PAID_FEATURES,
        "store_product_ids": {"google_play": "exam_prep_annual"},
        "sort": 20,
    },
    {
        "code": "level_pass",
        "name": "Level Pass",
        "summary": "One payment for about six months. It never renews.",
        "kind": PlanKind.PASS,
        "access_days": 183,
        "price_minor": 999_900,
        "refund_days": 7,
        "allowances": _paid_allowances(),
        "credits": {},
        "features": _PAID_FEATURES,
        "store_product_ids": {"google_play": "level_pass"},
        "sort": 30,
    },
    {
        "code": "mock_oral",
        "name": "Mock oral exam",
        "summary": "A speaking exam with a human examiner by video call, with a written report.",
        "kind": PlanKind.ADDON,
        "price_minor": 199_900,
        "refund_days": 0,
        "allowances": {},
        "credits": {"mock_oral": 1},
        "features": ["One mock oral exam with an examiner", "Rubric scores and comments"],
        "sort": 40,
    },
    {
        "code": "voice_minutes_60",
        "name": "60 extra voice minutes",
        "summary": "Used after your plan's minutes run out. Valid for 12 months.",
        "kind": PlanKind.ADDON,
        "price_minor": 19_900,
        "refund_days": 0,
        "allowances": {},
        "credits": {"voice_seconds": 3600},
        "features": ["60 voice minutes for speaking practice and voice chat"],
        "sort": 50,
    },
]


async def ensure_plans(session: AsyncSession) -> None:
    """Adds any seed plan the catalogue lacks (migration 0014 seeds them; this keeps a wiped
    database working). Existing plans are left exactly as staff set them."""
    rows = [
        {
            "id": uuid.uuid4(),
            "period_months": None,
            "access_days": None,
            "store_product_ids": {},
            "currency": "INR",
            "gst_rate_bp": 1800,
            "price_approved": False,
            "active": True,
            **plan,
        }
        for plan in SEED_PLANS
    ]
    await session.execute(
        insert(Plan).values(rows).on_conflict_do_nothing(index_elements=[Plan.code])
    )


async def load_plans(session: AsyncSession, *, active_only: bool = False) -> list[Plan]:
    stmt = select(Plan).order_by(Plan.sort, Plan.code)
    if active_only:
        stmt = stmt.where(Plan.active)
    plans = list(await session.scalars(stmt))
    if not plans:
        await ensure_plans(session)
        plans = list(await session.scalars(stmt))
    return plans


async def get_plan(session: AsyncSession, code: str) -> Plan | None:
    plans = await load_plans(session)
    return next((p for p in plans if p.code == code), None)


def allowance(plan: Plan, kind: str) -> dict[str, Any] | None:
    """The plan's allowance for a kind of use, or None when the plan doesn't limit it."""
    value = plan.allowances.get(kind)
    return value if isinstance(value, dict) else None
