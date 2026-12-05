"""The product event taxonomy (PRD ANL-FR-06, docs/ANALYTICS.md).

Most of the PRD's list (sign-up, lesson start and finish, AI feature use, mock completion,
purchases, cancellations, reports) is already in the service's own records, which the
dashboards read without any extra tracking. ``RECORD_EVENTS`` names where each one lives.

The apps send only what records can't show (``AnalyticsEvent``), and only for learners who
allowed it. Every property is an enumerated value, a code or a number: there is no field that
could carry free text, audio or contact details, and unknown properties are refused.
"""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

Platform = Literal["web", "android", "ios"]
Code = Annotated[str, Field(pattern=r"^[a-z0-9_]{2,40}$")]
OnboardingStep = Literal["route", "level", "exam", "preferences"]
Feature = Literal[
    "courses",
    "grammar",
    "vocabulary",
    "review",
    "tutor",
    "writing",
    "speaking",
    "listening",
    "exams",
    "progress",
    "plan",
]
PaywallSurface = Literal["plans_page", "plan_page", "quota_message"]


class Props(BaseModel):
    model_config = ConfigDict(extra="forbid")


class NoProps(Props):
    pass


class StepProps(Props):
    step: OnboardingStep


class FeatureProps(Props):
    feature: Feature


class PaywallProps(Props):
    surface: PaywallSurface


class PlanProps(Props):
    plan_code: Code


class NotificationProps(Props):
    kind: Code


class QuotaProps(Props):
    kind: Code


class _Event(BaseModel):
    model_config = ConfigDict(extra="forbid")

    occurred_at: datetime
    platform: Platform
    app_version: Annotated[str, Field(pattern=r"^\d+\.\d+\.\d+$")] | None = None


class OnboardingStepViewed(_Event):
    name: Literal["onboarding_step_viewed"]
    props: StepProps


class OnboardingStepCompleted(_Event):
    name: Literal["onboarding_step_completed"]
    props: StepProps


class FeatureOpened(_Event):
    name: Literal["feature_opened"]
    props: FeatureProps


class PaywallViewed(_Event):
    name: Literal["paywall_viewed"]
    props: PaywallProps


class PlanChosen(_Event):
    name: Literal["plan_chosen"]
    props: PlanProps


class NotificationOpened(_Event):
    name: Literal["notification_opened"]
    props: NotificationProps


class QuotaMessageShown(_Event):
    name: Literal["quota_message_shown"]
    props: QuotaProps


class WeeklySummaryOpened(_Event):
    name: Literal["weekly_summary_opened"]
    props: NoProps


AnalyticsEvent = Annotated[
    OnboardingStepViewed
    | OnboardingStepCompleted
    | FeatureOpened
    | PaywallViewed
    | PlanChosen
    | NotificationOpened
    | QuotaMessageShown
    | WeeklySummaryOpened,
    Field(discriminator="name"),
]

EVENT_NAMES: tuple[str, ...] = (
    "onboarding_step_viewed",
    "onboarding_step_completed",
    "feature_opened",
    "paywall_viewed",
    "plan_chosen",
    "notification_opened",
    "quota_message_shown",
    "weekly_summary_opened",
)

# Everything else the PRD lists, and the record it is read from (no extra tracking).
RECORD_EVENTS: dict[str, str] = {
    "sign_up": "identity.users (created_at)",
    "onboarding_completed": "identity.learner_profiles (created_at)",
    "lesson_started": "learning.lesson_progress",
    "lesson_completed": "learning.lesson_progress (completed_at)",
    "ai_feature_used": "ai.calls (feature, status)",
    "writing_submitted": "writing.submissions",
    "speaking_answered": "speech.attempts (kind task)",
    "mock_completed": "exams.attempts (status completed)",
    "checkout_started": "billing.checkouts",
    "purchase": "billing.payments",
    "cancellation": "billing.subscriptions (cancelled_at)",
    "refund": "billing.refunds",
    "ai_answer_reported": "quality.reports",
}
