"""AI tutor conversations, scoped to one user.

Writing messages belongs to the AI gateway, which is not built yet; the write methods exist so
the gateway can use them and so storage and isolation are tested now.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.tutor.models import (
    AIConversation,
    AIMessage,
    ConversationMode,
    MessageRole,
)
from deutschai.platform.pagination import PageParams, keyset_page


class TutorRepository:
    def __init__(self, session: AsyncSession, user_id: uuid.UUID) -> None:
        self.session = session
        self.user_id = user_id

    async def create_conversation(
        self, mode: ConversationMode, title: str | None = None, scenario_code: str | None = None
    ) -> AIConversation:
        row = AIConversation(
            user_id=self.user_id, mode=mode, title=title, scenario_code=scenario_code
        )
        self.session.add(row)
        await self.session.flush()
        await self.session.refresh(row)
        return row

    async def add_message(
        self,
        conversation_id: uuid.UUID,
        role: MessageRole,
        content: str,
        *,
        provider: str | None = None,
        model: str | None = None,
        prompt_version: str | None = None,
        input_tokens: int | None = None,
        output_tokens: int | None = None,
    ) -> AIMessage:
        row = AIMessage(
            conversation_id=conversation_id,
            user_id=self.user_id,
            role=role,
            content=content,
            provider=provider,
            model=model,
            prompt_version=prompt_version,
            input_tokens=input_tokens,
            output_tokens=output_tokens,
        )
        self.session.add(row)
        await self.session.flush()
        await self.session.execute(
            update(AIConversation)
            .where(AIConversation.id == conversation_id, AIConversation.user_id == self.user_id)
            .values(last_message_at=datetime.now(UTC))
        )
        await self.session.refresh(row)
        return row

    async def get_conversation(self, conversation_id: uuid.UUID) -> AIConversation | None:
        return await self.session.scalar(
            select(AIConversation).where(
                AIConversation.id == conversation_id, AIConversation.user_id == self.user_id
            )
        )

    async def list_conversations(
        self, params: PageParams
    ) -> tuple[list[AIConversation], str | None]:
        stmt = select(AIConversation).where(AIConversation.user_id == self.user_id)
        return await keyset_page(
            self.session, stmt, [AIConversation.created_at, AIConversation.id], params
        )

    async def list_messages(
        self, conversation_id: uuid.UUID, params: PageParams
    ) -> tuple[list[AIMessage], str | None]:
        stmt = select(AIMessage).where(
            AIMessage.conversation_id == conversation_id, AIMessage.user_id == self.user_id
        )
        return await keyset_page(
            self.session, stmt, [AIMessage.created_at, AIMessage.id], params, direction="asc"
        )

    async def delete_conversation(self, conversation_id: uuid.UUID) -> bool:
        result = await self.session.execute(
            delete(AIConversation).where(
                AIConversation.id == conversation_id, AIConversation.user_id == self.user_id
            )
        )
        return bool(result.rowcount)  # type: ignore[attr-defined]
