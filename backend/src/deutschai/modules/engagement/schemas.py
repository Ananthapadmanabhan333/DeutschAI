import uuid
from datetime import datetime
from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, StringConstraints

from deutschai.modules.engagement.models import AchievementStatus, NotificationCategory


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class NotificationOut(Read):
    id: uuid.UUID
    category: NotificationCategory
    title: str
    body: str
    data: dict[str, Any]
    read_at: datetime | None
    created_at: datetime


class ReadAllOut(BaseModel):
    marked_read: int


Code = Annotated[str, StringConstraints(pattern=r"^[a-z0-9_]{2,60}$")]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class AchievementCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: Code
    title: Title
    description: Description


class AchievementUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Title | None = None
    description: Description | None = None
    status: AchievementStatus | None = None


class AchievementOut(Read):
    id: uuid.UUID
    code: str
    title: str
    description: str
    status: AchievementStatus
    created_at: datetime
    updated_at: datetime


class EarnedAchievementOut(BaseModel):
    achievement: AchievementOut
    awarded_at: datetime
