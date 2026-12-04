"""The practice experiment: does personalised practice help more than general practice?

Design (docs/LEARNER_INTELLIGENCE.md):

- Unit: the learner. Arms: personalised and general practice, 50/50, assigned by a hash of
  the learner and experiment name, fixed at first exposure and stored with a baseline.
- Baseline: the learner's two weakest grammar topics at assignment (with enough evidence;
  those needing work first), the same topics personalised practice concentrates on.
- Primary outcome: the learner's accuracy on graded exercise answers (not practice) on their
  baseline weak topics during the OUTCOME_DAYS after assignment. Learners with fewer than
  MIN_OUTCOME_ANSWERS such answers have no outcome yet and are left out, which is reported.
- Analysis: difference in mean outcome between arms, a 95% interval and a two-sided p-value
  from Welch's test with a normal approximation. No conclusion is drawn below
  MIN_PER_ARM learners with an outcome in each arm.
"""

import hashlib
import math
import statistics
import uuid
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta

from deutschai.modules.insights.models import Arm

EXPERIMENT = "practice_personalisation_v1"
OUTCOME_DAYS = 14
MIN_OUTCOME_ANSWERS = 3
MIN_PER_ARM = 20


def assign_arm(user_id: uuid.UUID, experiment: str = EXPERIMENT) -> Arm:
    digest = hashlib.sha256(f"{experiment}:{user_id}".encode()).digest()
    return Arm.PERSONALISED if digest[0] % 2 == 0 else Arm.GENERAL


@dataclass(frozen=True)
class GradedAnswer:
    grammar_topic_id: uuid.UUID | None
    correct: bool
    at: datetime


def outcome(
    assigned_at: datetime, weak_topic_ids: Iterable[str], answers: Iterable[GradedAnswer]
) -> tuple[float | None, int]:
    """(accuracy on baseline weak topics in the outcome window, number of such answers)."""
    topics = {uuid.UUID(t) for t in weak_topic_ids}
    end = assigned_at + timedelta(days=OUTCOME_DAYS)
    relevant = [a for a in answers if a.grammar_topic_id in topics and assigned_at < a.at <= end]
    if len(relevant) < MIN_OUTCOME_ANSWERS:
        return None, len(relevant)
    return sum(a.correct for a in relevant) / len(relevant), len(relevant)


@dataclass(frozen=True)
class Comparison:
    n_personalised: int
    n_general: int
    mean_personalised: float | None
    mean_general: float | None
    difference: float | None  # personalised minus general
    ci_low: float | None
    ci_high: float | None
    p_value: float | None
    conclusion: str


def _normal_cdf(x: float) -> float:
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def compare(personalised: Sequence[float], general: Sequence[float]) -> Comparison:
    n_p, n_g = len(personalised), len(general)
    mean_p = statistics.fmean(personalised) if personalised else None
    mean_g = statistics.fmean(general) if general else None
    if n_p < MIN_PER_ARM or n_g < MIN_PER_ARM or mean_p is None or mean_g is None:
        return Comparison(
            n_p,
            n_g,
            mean_p,
            mean_g,
            None,
            None,
            None,
            None,
            f"Not enough data: at least {MIN_PER_ARM} learners with an outcome are needed in "
            f"each arm (now {n_p} personalised, {n_g} general). No conclusion can be drawn.",
        )
    diff = mean_p - mean_g
    se = math.sqrt(statistics.variance(personalised) / n_p + statistics.variance(general) / n_g)
    if se == 0:
        p = 0.0 if diff else 1.0
        low = high = diff
    else:
        z = diff / se
        p = 2 * (1 - _normal_cdf(abs(z)))
        low, high = diff - 1.96 * se, diff + 1.96 * se
    if p < 0.05:
        better = "personalised" if diff > 0 else "general"
        conclusion = (
            f"{better.capitalize()} practice led to higher accuracy on the weak topics "
            f"({diff:+.1%}, 95% interval {low:+.1%} to {high:+.1%}, p = {p:.3f})."
        )
    else:
        conclusion = (
            f"No clear difference ({diff:+.1%}, 95% interval {low:+.1%} to {high:+.1%}, "
            f"p = {p:.3f})."
        )
    return Comparison(n_p, n_g, mean_p, mean_g, diff, low, high, p, conclusion)
