"""Learner intelligence for one learner: the learner model, recommendations, practice sessions
and their experiment arm. Reads other modules only through their public functions."""

import random
import uuid
from collections.abc import Hashable
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.content import public as content
from deutschai.modules.content.scoring import InvalidResponseError, score, validate_response
from deutschai.modules.exams.public import ExamStatus, exam_status
from deutschai.modules.identity.public import learning_goals, teaching_preferences
from deutschai.modules.insights import model, practice
from deutschai.modules.insights.experiment import EXPERIMENT, assign_arm
from deutschai.modules.insights.models import (
    Arm,
    ExperimentAssignment,
    PracticeItem,
    PracticeSession,
)
from deutschai.modules.insights.schemas import (
    Accuracy,
    Activity,
    AiObservations,
    ExamModuleOut,
    ExamSummary,
    ForecastOut,
    Goals,
    LearnerInsights,
    MasteryOut,
    PracticeItemOut,
    PracticeSessionOut,
    RecommendationOut,
    WeakWordOut,
    WordSummary,
)
from deutschai.modules.learning import public as learning
from deutschai.modules.speech.public import ai_observed_error_categories as speech_observations
from deutschai.modules.tutor.public import ai_observed_error_categories as tutor_observations
from deutschai.modules.writing.public import ai_observed_error_categories as writing_observations
from deutschai.platform.config import Settings
from deutschai.platform.errors import AppError, conflict, not_found
from deutschai.platform.ids import uuid7

SKILL_TITLES = {
    "listening": "Listening",
    "reading": "Reading",
    "writing": "Writing",
    "speaking": "Speaking",
    "grammar": "Grammar",
    "vocabulary": "Vocabulary",
}
SKILL_LINKS = {"listening": "/listening", "speaking": "/speaking", "writing": "/writing"}
CATEGORY_TITLES = {
    "gender": "Noun gender",
    "case": "Case",
    "adjective_ending": "Adjective endings",
    "verb_position": "Word order",
    "conjugation": "Verb forms",
    "preposition": "Prepositions",
    "spelling": "Spelling",
    "vocabulary": "Vocabulary",
    "other": "Other",
}
AI_WINDOW = timedelta(days=30)
MIN_PRACTICE_POOL = 3
EXAM_NOTE = (
    "From your timed mock exams on DeutschAI's own practice papers: practice estimates, not "
    "exam results or predictions of them. DeutschAI is not affiliated with any exam provider."
)
EVIDENCE_NOTE = (
    "Built only from results DeutschAI checked: scored exercise and practice answers, word "
    "reviews and completed lessons. What the AI tutor noticed is shown separately and does "
    "not change these estimates."
)


def _pct(value: float | None) -> int | None:
    return None if value is None else round(value * 100)


def _tz(name: str) -> ZoneInfo:
    try:
        return ZoneInfo(name)
    except (KeyError, ValueError):
        return ZoneInfo("UTC")


class InsightsService:
    async def ai_observations(self) -> dict[str, int]:
        """Error categories the AI tutor and the writing feedback reported in the last 30
        days. AI observations, never evidence."""
        since = self.now - AI_WINDOW
        counts = dict(await tutor_observations(self.session, self.user_id, since=since))
        for source in (writing_observations, speech_observations):
            for category, count in (await source(self.session, self.user_id, since=since)).items():
                counts[category] = counts.get(category, 0) + count
        return counts

    def __init__(
        self,
        session: AsyncSession,
        user_id: uuid.UUID,
        settings: Settings,
        now: datetime | None = None,
    ) -> None:
        self.session = session
        self.user_id = user_id
        self.settings = settings
        self.now = now or datetime.now(UTC)
        self.all_answers: list[model.Observation] = []

    # --- evidence ----------------------------------------------------------------------------

    async def _practice_answers(self) -> list[PracticeItem]:
        rows = await self.session.scalars(
            select(PracticeItem)
            .where(PracticeItem.user_id == self.user_id, PracticeItem.answered_at.is_not(None))
            .order_by(PracticeItem.answered_at)
        )
        return list(rows.all())

    async def observations(
        self,
    ) -> tuple[list[model.Observation], list[model.Observation], list[learning.AnswerEvidence]]:
        """(by grammar topic, by error category, the graded answers themselves).

        Every answer also feeds ``self.all_answers`` (keyed by question), for overall accuracy.
        """
        graded = await learning.answer_evidence(self.session, self.user_id)
        practised = await self._practice_answers()
        tags = await content.question_tags(
            self.session, [a.question_id for a in graded] + [p.question_id for p in practised]
        )
        answers: list[tuple[uuid.UUID, bool, datetime, str]] = [
            (a.question_id, a.is_correct, a.answered_at, "exercise") for a in graded
        ] + [
            (p.question_id, bool(p.is_correct), p.answered_at, "practice")
            for p in practised
            if p.answered_at is not None
        ]
        by_topic: list[model.Observation] = []
        by_category: list[model.Observation] = []
        self.by_skill: list[model.Observation] = []
        self.all_answers = [
            model.Observation(question_id, correct, at, source)  # type: ignore[arg-type]
            for question_id, correct, at, source in answers
        ]
        for question_id, correct, at, source in answers:
            tag = tags.get(question_id)
            if tag is None:
                continue
            if tag.grammar_topic_id is not None:
                by_topic.append(model.Observation(tag.grammar_topic_id, correct, at, source))  # type: ignore[arg-type]
            self.by_skill.append(model.Observation(tag.skill, correct, at, source))  # type: ignore[arg-type]
            if tag.error_category is not None:
                by_category.append(
                    model.Observation(tag.error_category.value, correct, at, source)  # type: ignore[arg-type]
                )
        return by_topic, by_category, graded

    # --- the learner model -------------------------------------------------------------------

    async def _topic_mastery(
        self, observations: list[model.Observation]
    ) -> tuple[list[model.Mastery], dict[uuid.UUID, content.TopicInfo]]:
        masteries = model.mastery(observations, self.now)
        topics = await content.grammar_topics(
            self.session,
            [m.key for m in masteries],  # type: ignore[misc]
        )
        return masteries, topics

    def _mastery_out(self, m: model.Mastery, title: str, href: str | None) -> MasteryOut:
        enough = m.status != "not_enough_evidence"
        return MasteryOut(
            key=str(m.key),
            title=title,
            href=href,
            answers=m.answers,
            correct=m.correct,
            estimate_percent=_pct(m.estimate) if enough else None,
            confidence=m.confidence,
            status=m.status,
            trend_points=_pct(m.trend) if m.trend is not None and enough else None,
            last_practised=m.last_practised,
            recent=list(m.recent),
            explanation=m.explanation,
        )

    async def _words(self) -> WordSummary:
        cards = await learning.card_evidence(self.session, self.user_id)
        by_word: dict[uuid.UUID, list[Any]] = {}
        for c in cards:
            by_word.setdefault(c.vocabulary_item_id, []).append(
                (
                    c.repetitions,
                    c.lapses,
                    c.ease_permille,
                    c.interval_minutes,
                    c.due_at,
                    c.last_reviewed_at,
                    [r.value for r in c.recent_ratings],
                )
            )
        strengths = [model.word_strength(word_id, rows) for word_id, rows in by_word.items()]
        counts = {status: 0 for status in ("new", "weak", "learning", "strong")}
        for s in strengths:
            counts[s.status] += 1
        weak = sorted((s for s in strengths if s.status == "weak"), key=lambda s: -s.lapses)[:12]
        language = (await teaching_preferences(self.session, self.user_id)).explanation_language
        words = await content.words(self.session, [s.vocabulary_item_id for s in weak])
        return WordSummary(
            counts=counts,
            weak=[
                WeakWordOut(
                    vocabulary_item_id=s.vocabulary_item_id,
                    lemma=words[s.vocabulary_item_id].lemma,
                    article=(
                        a.value if (a := words[s.vocabulary_item_id].article) is not None else None
                    ),
                    translation=(
                        words[s.vocabulary_item_id].translations.get(language.value)
                        or words[s.vocabulary_item_id].translations.get("en")
                    ),
                    status=s.status,
                    reason=s.reason,
                    due_at=s.due_at,
                )
                for s in weak
                if s.vocabulary_item_id in words
            ],
        )

    async def _forecast(self, goals: Any) -> model.Forecast:
        lessons = await content.visible_lessons_in_order(self.session)
        done = dict(await learning.completed_lessons(self.session, self.user_id))
        levels = model.levels_between(goals.current_level, goals.target_level)
        remaining = [
            lesson for lesson in lessons if lesson.cefr_level in levels and lesson.id not in done
        ]
        covered = {lesson.cefr_level for lesson in lessons}
        return model.forecast(
            completed_at=list(done.values()),
            remaining_lessons=len(remaining),
            target_level=levels[-1],
            now=self.now,
            exam_date=goals.exam_date,
            levels_without_lessons=[level for level in levels if level not in covered],
        )

    async def insights(self) -> LearnerInsights:
        goals = await learning_goals(self.session, self.user_id)
        tz = _tz(goals.timezone)
        by_topic, by_category, _ = await self.observations()
        masteries, topics = await self._topic_mastery(by_topic)
        month = self.now - timedelta(days=30)
        recent = [o for o in self.all_answers if o.at > month]
        older = [o for o in self.all_answers if month - timedelta(days=30) < o.at <= month]

        def acc(items: list[model.Observation]) -> Accuracy:
            right, total = model.accuracy(items)
            return Accuracy(
                correct=right, answers=total, percent=_pct(right / total) if total else None
            )

        stats = await learning.review_stats(self.session, self.user_id, tz, self.now)
        practice_done = await self.session.scalar(
            select(func.count())
            .select_from(PracticeSession)
            .where(
                PracticeSession.user_id == self.user_id, PracticeSession.completed_at.is_not(None)
            )
        )
        forecast = await self._forecast(goals)
        return LearnerInsights(
            generated_at=self.now,
            goals=Goals(
                current_level=goals.current_level,
                target_level=goals.target_level,
                target_exam=goals.target_exam,
                exam_date=goals.exam_date,
                daily_goal_minutes=goals.daily_goal_minutes,
            ),
            activity=Activity(
                streak_days=await learning.streak_days(self.session, self.user_id, tz, self.now),
                lessons_completed=len(await learning.completed_lessons(self.session, self.user_id)),
                reviews_due_now=stats.due_now,
                practice_sessions_completed=int(practice_done or 0),
            ),
            accuracy_last_30_days=acc(recent),
            accuracy_previous_30_days=acc(older),
            topics=[
                self._mastery_out(
                    m,
                    topics[m.key].title if m.key in topics else "A retired topic",  # type: ignore[index]
                    f"/grammar/{m.key}" if m.key in topics and topics[m.key].published else None,  # type: ignore[index]
                )
                for m in masteries
            ],
            categories=[
                self._mastery_out(m, CATEGORY_TITLES.get(str(m.key), str(m.key)), None)
                for m in model.mastery(by_category, self.now)
            ],
            skills=[
                self._mastery_out(
                    m, SKILL_TITLES.get(str(m.key), str(m.key)), SKILL_LINKS.get(str(m.key))
                )
                for m in model.mastery(self.by_skill, self.now)
            ],
            unresolved_mistakes=await learning.unresolved_mistake_categories(
                self.session, self.user_id
            ),
            words=await self._words(),
            forecast=ForecastOut(**forecast.__dict__),
            ai_observations=AiObservations(
                since=self.now - AI_WINDOW,
                categories=await self.ai_observations(),
                note=(
                    "Noticed by AI in your tutor conversations, corrections and writing "
                    "feedback. Nobody checked these, so they don't change your scores."
                ),
            ),
            exam=await self._exam_summary(),
            practice_personalised=await self.arm() is Arm.PERSONALISED,
            evidence_note=EVIDENCE_NOTE,
        )

    # --- exams (phase 13) --------------------------------------------------------------------

    async def _exam(self) -> ExamStatus | None:
        if not hasattr(self, "_exam_cache"):
            self._exam_cache = await exam_status(
                self.session, self.settings, self.user_id, self.now
            )
        return self._exam_cache

    async def _exam_summary(self) -> ExamSummary | None:
        exam = await self._exam()
        if exam is None:
            return None
        return ExamSummary(
            short_name=exam.short_name,
            phase=exam.phase,  # type: ignore[arg-type]
            days_left=exam.days_left,
            modules=[
                ExamModuleOut(
                    key=m.key,
                    title=m.title,
                    status=m.status,  # type: ignore[arg-type]
                    latest_percent=m.latest_percent,
                    target_percent=m.target_percent,
                    label=m.label,  # type: ignore[arg-type]
                )
                for m in exam.modules
            ],
            note=EXAM_NOTE,
        )

    async def _exam_recommendations(self) -> list[model.Recommendation]:
        """The exam sprint (PRD EXM-FR-07): weekly mocks and the weakest part in the last 28
        days, a light last 48 hours, and asking for the result afterwards."""
        exam = await self._exam()
        if exam is None or exam.papers == 0:
            return []
        out = []
        days = exam.days_left
        when = f"Your {exam.short_name} exam is in {days} day{'s' if days != 1 else ''}."
        if exam.phase == "final_days":
            out.append(
                model.Recommendation(
                    "exam_final_days",
                    "Keep it light before your exam",
                    "Review words you know and rest. A new mock exam now would only tire you.",
                    (when,),
                    "/review",
                    96,
                    "your_goals",
                )
            )
        elif exam.phase == "sprint":
            recent = exam.last_mock_at is not None and self.now - exam.last_mock_at < timedelta(
                days=7
            )
            if not recent:
                out.append(
                    model.Recommendation(
                        "exam_weekly_mock",
                        "Take this week's mock exam",
                        "In the last four weeks, one timed mock a week shows where you stand "
                        "and trains the timing.",
                        (
                            when,
                            "No mock in the last 7 days."
                            if exam.last_mock_at
                            else "No mock exam yet.",
                        ),
                        "/exams",
                        88,
                        "your_goals",
                    )
                )
            if exam.weakest is not None:
                out.append(
                    model.Recommendation(
                        "exam_weakest_part",
                        f"Practise {exam.weakest.title}",
                        f"Your weakest exam part recently: {exam.weakest.percent}% (a practice "
                        "estimate).",
                        (when,),
                        f"/exams/papers/{exam.weakest.paper_id}"
                        if exam.weakest.paper_id
                        else "/exams",
                        84,
                        "checked_results",
                    )
                )
        elif exam.phase == "after_exam" and days is not None and days >= -60:
            if not exam.result_reported:
                out.append(
                    model.Recommendation(
                        "exam_report_result",
                        "How did your exam go?",
                        "If you like, tell us your result. It stays private and helps check how "
                        "well DeutschAI's practice scores match real results.",
                        (f"Your {exam.short_name} exam was {-days} days ago.",),
                        "/exams#report",
                        70,
                        "your_goals",
                    )
                )
        elif exam.last_mock_at is None:
            out.append(
                model.Recommendation(
                    "exam_first_mock",
                    f"Try a {exam.short_name} practice paper",
                    "A first timed mock shows the exam's format and where you stand.",
                    (f"{exam.papers} practice paper{'s' if exam.papers != 1 else ''} available.",),
                    "/exams",
                    45,
                    "your_goals",
                )
            )
        return out

    # --- experiment --------------------------------------------------------------------------

    async def arm(self) -> Arm:
        """The learner's practice arm. Without the experiment everyone gets personalised
        practice; with it, the arm is fixed at first exposure, together with a baseline."""
        if not self.settings.practice_experiment_enabled:
            return Arm.PERSONALISED
        existing = await self.session.get(ExperimentAssignment, (self.user_id, EXPERIMENT))
        if existing is not None:
            return existing.arm
        by_topic, _, graded = await self.observations()
        weak = [str(m.key) for m in practice.weakest(model.mastery(by_topic, self.now))]
        right = sum(a.is_correct for a in graded)
        arm = assign_arm(self.user_id)
        await self.session.execute(
            insert(ExperimentAssignment)
            .values(
                user_id=self.user_id,
                experiment=EXPERIMENT,
                arm=arm,
                assigned_at=self.now,
                baseline={
                    "weak_topic_ids": weak,
                    "answers": len(graded),
                    "accuracy": round(right / len(graded), 4) if graded else None,
                },
            )
            .on_conflict_do_nothing()
        )
        await self.session.flush()
        stored = await self.session.get(ExperimentAssignment, (self.user_id, EXPERIMENT))
        return stored.arm if stored else arm

    # --- recommendations ---------------------------------------------------------------------

    async def _listening_recommendation(
        self, goals: Any, done: dict[uuid.UUID, Any]
    ) -> list[model.Recommendation]:
        """The next listening lesson at the learner's level: urgent when checked answers show
        listening needs work, gentle when there is no listening evidence yet."""
        lessons = [
            lesson
            for lesson in await content.listening_lessons(self.session)
            if lesson.id not in done
            and lesson.cefr_level in model.levels_between(goals.current_level, goals.target_level)
        ]
        if not lessons:
            return []
        lesson = lessons[0]
        listening = next(
            (m for m in model.mastery(self.by_skill, self.now) if m.key == "listening"), None
        )
        if listening is not None and listening.status == "needs_work":
            return [
                model.Recommendation(
                    "listening",
                    f"Practise listening: {lesson.title}",
                    f"{listening.answers - listening.correct} of your {listening.answers} "
                    f"listening answers were wrong, so your estimated listening mastery is "
                    f"{_pct(listening.estimate)}%.",
                    (listening.explanation,),
                    f"/lessons/{lesson.id}",
                    78,
                    "checked_results",
                )
            ]
        if listening is None:
            return [
                model.Recommendation(
                    "listening",
                    f"Try a listening lesson: {lesson.title}",
                    "You haven't practised listening yet. Exam and everyday German need it as "
                    "much as reading.",
                    (f"{lesson.course_title} ({lesson.cefr_level.value}).",),
                    f"/lessons/{lesson.id}",
                    50,
                    "your_goals",
                )
            ]
        return []

    async def recommendations(self) -> list[RecommendationOut]:
        arm = await self.arm()
        goals = await learning_goals(self.session, self.user_id)
        tz = _tz(goals.timezone)
        by_topic, _, graded = await self.observations()
        masteries, topics = await self._topic_mastery(by_topic)
        stats = await learning.review_stats(self.session, self.user_id, tz, self.now)
        done = dict(await learning.completed_lessons(self.session, self.user_id))
        lessons = await content.visible_lessons_in_order(self.session)
        pool = await self._pool()
        candidates: list[model.Recommendation] = []

        if goals.current_level is None:
            candidates.append(
                model.Recommendation(
                    "set_level",
                    "Tell us your level",
                    "Explanations, practice and forecasts assume A1 until you set your level.",
                    ("No level in your profile yet.",),
                    "/settings",
                    95,
                    "your_goals",
                )
            )
        if stats.due_now:
            candidates.append(
                model.Recommendation(
                    "review_due",
                    f"Review {stats.due_now} {'word' if stats.due_now == 1 else 'words'} due now",
                    "They are due today. Reviewing on time is what moves words into long-term "
                    "memory.",
                    (f"{stats.due_now} due now, {stats.due_today} due today.",),
                    "/review",
                    90 + min(stats.due_now, 50) / 5,
                    "checked_results",
                )
            )
        if len(pool) >= MIN_PRACTICE_POOL:
            if arm is Arm.PERSONALISED:
                for m in [m for m in masteries if m.status == "needs_work"][:2]:
                    title = topics[m.key].title if m.key in topics else "a topic"  # type: ignore[index]
                    wrong = m.answers - m.correct
                    candidates.append(
                        model.Recommendation(
                            "practise_topic",
                            f"Practise {title}",
                            f"{wrong} of your {m.answers} answers on {title} were wrong, so your "
                            f"estimated mastery is {_pct(m.estimate)}%.",
                            (
                                m.explanation,
                                "Recent answers: "
                                + ", ".join("right" if r else "wrong" for r in m.recent)
                                + " (newest first).",
                            ),
                            "/practice",
                            80 + (model.NEEDS_WORK_BELOW - m.estimate) * 50,
                            "checked_results",
                            {"practice_topic_id": str(m.key)},
                        )
                    )
            candidates.append(
                model.Recommendation(
                    "practice",
                    "Do a short practice session",
                    (
                        "Eight questions chosen for you: your weakest topics first, then "
                        "questions you got wrong before."
                        if arm is Arm.PERSONALISED
                        else "Eight questions from exercises you have already done."
                    ),
                    (f"{len(pool)} questions available from exercises you have done.",),
                    "/practice",
                    55,
                    "checked_results",
                )
            )
        next_lesson = next(
            (
                lesson
                for lesson in lessons
                if lesson.id not in done
                and lesson.cefr_level
                in model.levels_between(goals.current_level, goals.target_level)
            ),
            None,
        )
        if next_lesson is not None:
            forecast = await self._forecast(goals)
            behind = forecast.on_track_for_exam is False
            evidence = [f"Next in {next_lesson.course_title} ({next_lesson.cefr_level.value})."]
            if forecast.status == "forecast":
                evidence.append(forecast.explanation)
            candidates.append(
                model.Recommendation(
                    "continue_lesson",
                    f"Continue: {next_lesson.title}",
                    (
                        f"At your current pace you would finish after your exam. Aim for "
                        f"{forecast.needed_per_week} lessons a week."
                        if behind
                        else "The next lesson in your course."
                    ),
                    tuple(evidence),
                    f"/lessons/{next_lesson.id}",
                    86 if behind else 60,
                    "your_goals",
                )
            )
        candidates += await self._listening_recommendation(goals, done)
        candidates += await self._exam_recommendations()
        observed = await self.ai_observations()
        for category, count in sorted(observed.items(), key=lambda kv: -kv[1])[:1]:
            if count >= 3:
                name = CATEGORY_TITLES.get(category, category).lower()
                candidates.append(
                    model.Recommendation(
                        "tutor_observation",
                        f"Ask the tutor for {name} exercises",
                        f"AI feedback noticed {count} {name} errors in your German this month. "
                        "This is an AI observation that nobody checked.",
                        (f"{count} AI-reported {name} errors in the last 30 days.",),
                        "/tutor/ask?tool=exercises",
                        40,
                        "ai_observation",
                    )
                )
        del graded
        return [
            RecommendationOut(
                kind=r.kind,
                title=r.title,
                reason=r.reason,
                evidence=list(r.evidence),
                href=r.href,
                basis=r.basis,
                action=dict(r.action),
            )
            for r in model.rank(candidates)
        ]

    # --- practice ----------------------------------------------------------------------------

    async def _pool(self) -> list[content.PracticeQuestion]:
        exercise_ids = await learning.submitted_exercise_ids(self.session, self.user_id)
        return await content.practice_pool(self.session, sorted(exercise_ids))

    async def create_practice(self, topic_id: uuid.UUID | None) -> PracticeSessionOut:
        arm = await self.arm()
        if topic_id is not None and arm is not Arm.PERSONALISED:
            raise conflict(
                "practice_focus_unavailable",
                "Topic practice isn't available in your practice mode",
                "Start a practice session without a topic.",
            )
        pool = await self._pool()
        if len(pool) < MIN_PRACTICE_POOL:
            raise conflict(
                "practice_not_available",
                "Not enough to practise yet",
                "Practice uses questions from exercises you have already done. Complete a "
                "lesson's exercises first.",
            )
        session_id = uuid7()
        rng = random.Random(session_id.int)  # noqa: S311 (reproducible, not security-relevant)
        candidates = [practice.Candidate(q.question.id, q.grammar_topic_id) for q in pool]
        if arm is Arm.PERSONALISED:
            by_topic, _, graded = await self.observations()
            masteries, topics = await self._topic_mastery(by_topic)
            if topic_id is not None and topic_id not in {c.grammar_topic_id for c in candidates}:
                raise conflict(
                    "practice_topic_unavailable",
                    "There is nothing to practise on this topic yet",
                    "Practice uses exercises you have already done on the topic.",
                )
            wrong: dict[uuid.UUID, datetime] = {}
            for answer in graded:
                if not answer.is_correct:
                    wrong[answer.question_id] = answer.answered_at
            for item in await self._practice_answers():
                if item.is_correct is False and item.answered_at is not None:
                    wrong[item.question_id] = max(
                        item.answered_at, wrong.get(item.question_id, item.answered_at)
                    )
            mastery_by_topic: dict[Hashable, model.Mastery] = {m.key: m for m in masteries}
            picks = practice.personalised(
                candidates,
                mastery_by_topic,
                {t.id: t.title for t in topics.values()},
                wrong,
                rng,
                focus_topic_id=topic_id,
            )
        else:
            picks = practice.general(candidates, rng)
        row = PracticeSession(
            id=session_id,
            user_id=self.user_id,
            arm=arm,
            focus_topic_id=topic_id,
            item_count=len(picks),
        )
        self.session.add(row)
        await self.session.flush()
        self.session.add_all(
            PracticeItem(
                session_id=session_id,
                user_id=self.user_id,
                question_id=p.question_id,
                position=i,
                reason=p.reason[:300],
                grammar_topic_id=p.grammar_topic_id,
            )
            for i, p in enumerate(picks, start=1)
        )
        await self.session.flush()
        await self.session.commit()
        return await self.practice_session(session_id)

    async def _session(self, session_id: uuid.UUID) -> PracticeSession:
        row = await self.session.scalar(
            select(PracticeSession).where(
                PracticeSession.id == session_id, PracticeSession.user_id == self.user_id
            )
        )
        if row is None:
            raise not_found("Practice session")
        return row

    async def _questions(
        self, question_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, content.ScoringQuestion]:
        tags = await content.question_tags(self.session, question_ids)
        pool = await content.practice_pool(
            self.session, sorted({t.exercise_id for t in tags.values()})
        )
        return {q.question.id: q.question for q in pool}

    async def practice_session(self, session_id: uuid.UUID) -> PracticeSessionOut:
        row = await self._session(session_id)
        items = list(
            (
                await self.session.scalars(
                    select(PracticeItem)
                    .where(PracticeItem.session_id == row.id)
                    .order_by(PracticeItem.position)
                )
            ).all()
        )
        questions = await self._questions([i.question_id for i in items])
        focus = None
        if row.focus_topic_id is not None:
            found = await content.grammar_topics(self.session, [row.focus_topic_id])
            focus = found[row.focus_topic_id].title if row.focus_topic_id in found else None
        return PracticeSessionOut(
            id=row.id,
            created_at=row.created_at,
            completed_at=row.completed_at,
            personalised=row.arm is Arm.PERSONALISED,
            focus_topic=focus,
            item_count=row.item_count,
            correct_count=row.correct_count,
            items=[
                self._item_out(item, questions[item.question_id])
                for item in items
                if item.question_id in questions
            ],
        )

    def _item_out(self, item: PracticeItem, question: content.ScoringQuestion) -> PracticeItemOut:
        answered = item.answered_at is not None
        return PracticeItemOut(
            id=item.id,
            position=item.position,
            reason=item.reason,
            question=content.learner_view(question, item.position),
            answered=answered,
            is_correct=item.is_correct,
            response=item.response,
            correct_answer=question.answer if answered else None,
            explanation=question.explanation if answered else None,
        )

    async def answer(
        self, session_id: uuid.UUID, item_id: uuid.UUID, raw: dict[str, Any]
    ) -> PracticeItemOut:
        row = await self._session(session_id)
        item = await self.session.scalar(
            select(PracticeItem)
            .where(PracticeItem.id == item_id, PracticeItem.session_id == row.id)
            .with_for_update()
        )
        if item is None:
            raise not_found("Practice question")
        if item.answered_at is not None:
            raise conflict("question_already_answered", "This question has already been answered")
        question = (await self._questions([item.question_id])).get(item.question_id)
        if question is None:
            raise conflict("question_unavailable", "This question is no longer available")
        try:
            cleaned = validate_response(question.type, raw)
        except InvalidResponseError as exc:
            raise AppError(
                status=400,
                code="invalid_response",
                title="The response does not match the question type",
                detail=str(exc),
            ) from exc
        result = score(question.type, question.answer, question.points, cleaned)
        item.response = cleaned
        item.is_correct = bool(result.is_correct)
        item.answered_at = datetime.now(UTC)
        await self.session.flush()
        answered = await self.session.scalars(
            select(PracticeItem.is_correct).where(
                PracticeItem.session_id == row.id, PracticeItem.answered_at.is_not(None)
            )
        )
        results = list(answered.all())
        row.correct_count = sum(bool(r) for r in results)
        if len(results) == row.item_count:
            row.completed_at = item.answered_at
        await self.session.commit()
        return self._item_out(item, question)

    async def recent_practice(self, limit: int = 10) -> list[PracticeSession]:
        rows = await self.session.scalars(
            select(PracticeSession)
            .where(PracticeSession.user_id == self.user_id)
            .order_by(PracticeSession.created_at.desc())
            .limit(limit)
        )
        return list(rows.all())
