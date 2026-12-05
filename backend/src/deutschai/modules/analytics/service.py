"""Consent and event intake (docs/ANALYTICS.md)."""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.analytics.models import Consent, Event, Subject
from deutschai.modules.analytics.schemas import AnalyticsConsentOut, BatchResult, EventBatch

CONSENT_VERSION = 1  # raise when what is collected changes, to ask again
MAX_AGE = timedelta(days=7)  # offline apps may send late; older events are dropped


class AnalyticsService:
    def __init__(
        self, session: AsyncSession, user_id: uuid.UUID, now: datetime | None = None
    ) -> None:
        self.session = session
        self.user_id = user_id
        self.now = now or datetime.now(UTC)

    async def consent(self) -> AnalyticsConsentOut:
        row = await self.session.get(Consent, self.user_id)
        if row is None or row.version < CONSENT_VERSION:
            return AnalyticsConsentOut(granted=None, version=CONSENT_VERSION, decided_at=None)
        return AnalyticsConsentOut(
            granted=row.granted, version=row.version, decided_at=row.decided_at
        )

    async def set_consent(self, granted: bool) -> AnalyticsConsentOut:
        await self.session.execute(
            insert(Consent)
            .values(
                user_id=self.user_id,
                granted=granted,
                version=CONSENT_VERSION,
                decided_at=self.now,
            )
            .on_conflict_do_update(
                index_elements=[Consent.user_id],
                set_={"granted": granted, "version": CONSENT_VERSION, "decided_at": self.now},
            )
        )
        if not granted:
            # Withdrawing consent also removes what was collected under it.
            subject = await self._subject(create=False)
            if subject is not None:
                await self.session.delete(subject)
        await self.session.commit()
        return await self.consent()

    async def _subject(self, *, create: bool) -> Subject | None:
        subject = await self.session.scalar(select(Subject).where(Subject.user_id == self.user_id))
        if subject is None and create:
            await self.session.execute(
                insert(Subject)
                .values(id=uuid.uuid4(), user_id=self.user_id)
                .on_conflict_do_nothing(index_elements=[Subject.user_id])
            )
            subject = await self.session.scalar(
                select(Subject).where(Subject.user_id == self.user_id)
            )
        return subject

    async def ingest(self, batch: EventBatch) -> BatchResult:
        if (await self.consent()).granted is not True:
            return BatchResult(stored=0, dropped=len(batch.events), consent=False)
        subject = await self._subject(create=True)
        if subject is None:  # pragma: no cover - created just above
            raise RuntimeError("analytics subject missing")
        stored = dropped = 0
        for event in batch.events:
            at = min(event.occurred_at, self.now)
            if at < self.now - MAX_AGE:
                dropped += 1
                continue
            self.session.add(
                Event(
                    subject_id=subject.id,
                    name=event.name,
                    platform=event.platform,
                    app_version=event.app_version,
                    props=event.props.model_dump(mode="json"),
                    occurred_at=at,
                )
            )
            stored += 1
        await self.session.commit()
        return BatchResult(stored=stored, dropped=dropped, consent=True)
