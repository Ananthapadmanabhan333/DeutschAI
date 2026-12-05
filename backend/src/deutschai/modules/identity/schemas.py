import uuid
from datetime import date, datetime
from typing import Annotated
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from deutschai.modules.identity.models import Route, UserStatus
from deutschai.modules.identity.permissions import Permission, Role
from deutschai.platform.types import CefrLevel, ExplanationLanguage, UiLanguage


class ProfileIn(BaseModel):
    """Full replacement of the learner profile (PUT semantics)."""

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    explanation_language: ExplanationLanguage = ExplanationLanguage.EN
    ui_language: UiLanguage = UiLanguage.EN
    route: Route | None = None
    current_level: CefrLevel | None = None
    target_level: CefrLevel | None = None
    target_exam: str | None = Field(default=None, pattern=r"^[a-z0-9_]{2,40}$")
    exam_date: date | None = None
    daily_goal_minutes: int = Field(default=15, ge=5, le=240)
    timezone: str = Field(default="Asia/Kolkata", max_length=64)

    @field_validator("display_name")
    @classmethod
    def _strip_name(cls, value: str | None) -> str | None:
        return value.strip() or None if value is not None else None

    @field_validator("timezone")
    @classmethod
    def _known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ZoneInfoNotFoundError, ValueError) as exc:
            raise ValueError("unknown IANA time zone") from exc
        return value


class ProfileOut(ProfileIn):
    model_config = ConfigDict(from_attributes=True, extra="ignore")

    updated_at: datetime


class MeOut(BaseModel):
    user_id: uuid.UUID
    status: UserStatus
    roles: list[Role]
    permissions: list[Permission]
    profile: ProfileOut | None
    created_at: datetime


class AdminUserOut(BaseModel):
    user_id: uuid.UUID
    status: UserStatus
    roles: list[Role]
    profile: ProfileOut | None
    created_at: datetime
    last_seen_at: datetime | None


Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


class StatusChangeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: UserStatus
    reason: Reason  # recorded in the audit log (PRD CMS-NFR-02)


class AdminUserRow(BaseModel):
    user_id: uuid.UUID
    display_name: str | None
    status: UserStatus
    roles: list[Role]
    created_at: datetime
    last_seen_at: datetime | None
