"""Closed-beta invite codes (docs/LAUNCH.md).

Staff create a code for a cohort (a school, a partner, a recruitment wave) with a number of
uses and an optional end date. A learner enters it once; after that the account is in. Only a
SHA-256 hash of the code is stored, so a leaked database doesn't leak working codes.
"""

import hashlib
import re
import secrets
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.identity.models import Invite, InviteRedemption
from deutschai.platform.errors import AppError, not_found

# No 0/O, 1/I/L or 5/S, so codes survive being read aloud or copied by hand.
ALPHABET = "ABCDEFGHJKMNPQRTUVWXYZ2346789"
CODE_LENGTH = 12


def new_code() -> str:
    raw = "".join(secrets.choice(ALPHABET) for _ in range(CODE_LENGTH))
    return "-".join(raw[i : i + 4] for i in range(0, CODE_LENGTH, 4))


def normalise(code: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", code.upper())


def code_hash(code: str) -> str:
    return hashlib.sha256(normalise(code).encode()).hexdigest()


def invite_status(invite: Invite, now: datetime) -> str:
    if invite.revoked_at is not None:
        return "revoked"
    if invite.expires_at is not None and invite.expires_at <= now:
        return "expired"
    if invite.uses >= invite.max_uses:
        return "used_up"
    return "active"


def invalid() -> AppError:
    return AppError(
        status=400,
        code="invite_invalid",
        title="That invite code doesn't work",
        detail="Check the code, or ask whoever invited you for a new one.",
    )


class InviteService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def has_access(self, user_id: uuid.UUID) -> bool:
        return (
            await self.session.scalar(
                select(InviteRedemption.user_id).where(InviteRedemption.user_id == user_id)
            )
        ) is not None

    async def redeem(self, user_id: uuid.UUID, code: str, now: datetime | None = None) -> Invite:
        """Lets the learner in with ``code``. Entering a code again after getting in is a
        no-op (the first invite stays theirs)."""
        now = now or datetime.now(UTC)
        existing = await self.session.get(InviteRedemption, user_id)
        if existing is not None:
            first = await self.session.get(Invite, existing.invite_id)
            if first is not None:
                return first
        if len(normalise(code)) != CODE_LENGTH:
            raise invalid()
        invite = await self.session.scalar(
            select(Invite).where(Invite.code_hash == code_hash(code)).with_for_update()
        )
        if invite is None:
            raise invalid()
        status = invite_status(invite, now)
        if status == "used_up":
            raise AppError(
                status=409,
                code="invite_used_up",
                title="This invite code has been used up",
                detail="Ask whoever invited you for a new one.",
            )
        if status != "active":
            raise AppError(
                status=409,
                code="invite_expired",
                title="This invite code is no longer valid",
                detail="Ask whoever invited you for a new one.",
            )
        invite.uses += 1
        self.session.add(InviteRedemption(user_id=user_id, invite_id=invite.id))
        await self.session.commit()
        return invite

    async def create(
        self,
        *,
        label: str,
        cohort: str,
        max_uses: int,
        expires_at: datetime | None,
        created_by: uuid.UUID,
    ) -> tuple[Invite, str]:
        code = new_code()
        invite = Invite(
            code_hash=code_hash(code),
            hint=normalise(code)[-4:],
            label=label,
            cohort=cohort,
            max_uses=max_uses,
            expires_at=expires_at,
            created_by=created_by,
        )
        self.session.add(invite)
        await self.session.commit()
        await self.session.refresh(invite)
        return invite, code

    async def list(self) -> list[Invite]:
        return list(
            (await self.session.scalars(select(Invite).order_by(Invite.created_at.desc()))).all()
        )

    async def revoke(self, invite_id: uuid.UUID, now: datetime | None = None) -> Invite:
        invite = await self.session.get(Invite, invite_id)
        if invite is None:
            raise not_found("Invite")
        if invite.revoked_at is None:
            invite.revoked_at = now or datetime.now(UTC)
            await self.session.commit()
            await self.session.refresh(invite)
        return invite

    async def cohorts(self) -> dict[uuid.UUID, str]:
        """Each invited learner's cohort."""
        rows = await self.session.execute(
            select(InviteRedemption.user_id, Invite.cohort).join(
                Invite, Invite.id == InviteRedemption.invite_id
            )
        )
        return {user_id: cohort for user_id, cohort in rows.all()}
