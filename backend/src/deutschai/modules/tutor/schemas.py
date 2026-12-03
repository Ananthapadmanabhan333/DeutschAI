import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict

from deutschai.modules.tutor.models import ConversationMode, ConversationStatus, MessageRole


class Read(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ConversationOut(Read):
    id: uuid.UUID
    mode: ConversationMode
    title: str | None
    scenario_code: str | None
    status: ConversationStatus
    created_at: datetime
    last_message_at: datetime | None


class MessageOut(Read):
    id: uuid.UUID
    role: MessageRole
    content: str
    model: str | None
    prompt_version: str | None
    created_at: datetime
    ai_generated: bool
