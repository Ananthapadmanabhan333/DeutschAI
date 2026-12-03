import uuid

from fastapi import APIRouter, status

from deutschai.modules.identity import CurrentUser
from deutschai.modules.tutor.models import MessageRole
from deutschai.modules.tutor.repository import TutorRepository
from deutschai.modules.tutor.schemas import ConversationOut, MessageOut
from deutschai.platform.db import DbSession
from deutschai.platform.errors import not_found
from deutschai.platform.pagination import Page, Pagination

router = APIRouter(prefix="/v1/ai/conversations", tags=["ai tutor"])


@router.get("", response_model=Page[ConversationOut], summary="Your AI tutor conversations")
async def list_conversations(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[ConversationOut]:
    rows, cursor = await TutorRepository(session, user.user_id).list_conversations(page)
    return Page(items=[ConversationOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/{conversation_id}", response_model=ConversationOut)
async def get_conversation(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> ConversationOut:
    row = await TutorRepository(session, user.user_id).get_conversation(conversation_id)
    if row is None:
        raise not_found("Conversation")
    return ConversationOut.model_validate(row)


@router.get("/{conversation_id}/messages", response_model=Page[MessageOut])
async def list_messages(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession, page: Pagination
) -> Page[MessageOut]:
    repo = TutorRepository(session, user.user_id)
    if await repo.get_conversation(conversation_id) is None:
        raise not_found("Conversation")
    rows, cursor = await repo.list_messages(conversation_id, page)
    return Page(
        items=[
            MessageOut(
                id=m.id,
                role=m.role,
                content=m.content,
                model=m.model,
                prompt_version=m.prompt_version,
                created_at=m.created_at,
                ai_generated=m.role is MessageRole.ASSISTANT,
            )
            for m in rows
        ],
        next_cursor=cursor,
    )


@router.delete(
    "/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a conversation and all its messages",
)
async def delete_conversation(
    conversation_id: uuid.UUID, user: CurrentUser, session: DbSession
) -> None:
    if not await TutorRepository(session, user.user_id).delete_conversation(conversation_id):
        raise not_found("Conversation")
    await session.commit()
