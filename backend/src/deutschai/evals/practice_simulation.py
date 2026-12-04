"""SIMULATION of the practice experiment with synthetic learners.

    uv run --directory backend python -m deutschai.evals.practice_simulation [--replications N]

This does NOT show that personalised practice helps real learners. It checks the experiment
itself: that the selection code, the outcome definition and the analysis work together, and
how many learners per arm are needed to detect an effect of a given size. Real evidence needs
real learner activity (docs/LEARNER_INTELLIGENCE.md).

The assumed learner: six grammar topics, each with a true skill between 0.25 and 0.9 (the
chance of answering a question on it correctly). Before the experiment each learner answers
four graded questions per topic. Then they do three practice sessions of eight questions,
chosen by the real personalised or general selection code. Every practice question on a
topic raises that skill by LEARNING_RATE of the remaining gap; nothing else changes it.
Afterwards each learner answers three graded questions per baseline weak topic, and the real
outcome and comparison functions are applied.

Whether real learning works like this is exactly what the real experiment must find out.
"""

import argparse
import random
import statistics
import uuid
from datetime import UTC, datetime, timedelta

from deutschai.modules.insights import experiment, model, practice

TOPICS = 6
QUESTIONS_PER_TOPIC = 5
BASELINE_ANSWERS = 4
SESSIONS = 3
OUTCOME_ANSWERS = 3
LEARNING_RATE = 0.04
START = datetime(2026, 1, 1, tzinfo=UTC)


def simulate_learner(
    personalised: bool, rng: random.Random, learning_rate: float = LEARNING_RATE
) -> float | None:
    topics = [uuid.UUID(int=rng.getrandbits(128)) for _ in range(TOPICS)]
    skill = {t: rng.uniform(0.25, 0.9) for t in topics}
    titles = {t: f"topic {i}" for i, t in enumerate(topics)}
    pool = [
        practice.Candidate(uuid.UUID(int=rng.getrandbits(128)), t)
        for t in topics
        for _ in range(QUESTIONS_PER_TOPIC)
    ]
    topic_of = {c.question_id: t for t in topics for c in pool if c.grammar_topic_id == t}

    # Baseline: graded answers in the ten days before assignment.
    history: list[model.Observation] = []
    wrong: dict[uuid.UUID, datetime] = {}
    for t in topics:
        for q in [c for c in pool if c.grammar_topic_id == t][:BASELINE_ANSWERS]:
            at = START - timedelta(days=rng.uniform(1, 10))
            correct = rng.random() < skill[t]
            history.append(model.Observation(t, correct, at, "exercise"))
            if not correct:
                wrong[q.question_id] = at
    weak = [str(m.key) for m in practice.weakest(model.mastery(history, START))]

    # Practice sessions over the outcome window.
    for session in range(SESSIONS):
        now = START + timedelta(days=1 + 4 * session)
        if personalised:
            masteries = {m.key: m for m in model.mastery(history, now)}
            picks = practice.personalised(pool, masteries, titles, wrong, rng)
        else:
            picks = practice.general(pool, rng)
        for pick in picks:
            t = topic_of[pick.question_id]
            correct = rng.random() < skill[t]
            history.append(model.Observation(t, correct, now, "practice"))
            if not correct:
                wrong[pick.question_id] = now
            skill[t] += learning_rate * (1 - skill[t])

    # Graded answers after practice, on every topic (the outcome keeps the weak ones).
    graded = [
        experiment.GradedAnswer(t, rng.random() < skill[t], START + timedelta(days=13))
        for t in topics
        for _ in range(OUTCOME_ANSWERS)
    ]
    value, _ = experiment.outcome(START, weak, graded)
    return value


def run_trial(
    per_arm: int, rng: random.Random, learning_rate: float = LEARNING_RATE
) -> experiment.Comparison:
    def arm(personalised: bool) -> list[float]:
        values = (simulate_learner(personalised, rng, learning_rate) for _ in range(per_arm))
        return [v for v in values if v is not None]

    return experiment.compare(arm(True), arm(False))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--replications", type=int, default=100)
    parser.add_argument("--seed", type=int, default=20261204)
    args = parser.parse_args()
    rng = random.Random(args.seed)  # noqa: S311 (simulation, not security)
    print("SIMULATION with synthetic learners and an assumed learning model.")
    print("It tests the experiment's machinery, not whether practice helps real learners.\n")
    for rate, label in ((0.0, "no"), (LEARNING_RATE, "small"), (0.20, "large")):
        check = ": an A/A check, about 5% should be detected" if not rate else ""
        print(f"Learning rate {rate:.2f} per practice question ({label} assumed effect{check})")
        print("Learners per arm | Mean difference | Detected (p < 0.05) in")
        for per_arm in (20, 50, 100, 200):
            trials = [run_trial(per_arm, rng, rate) for _ in range(args.replications)]
            diffs = [t.difference for t in trials if t.difference is not None]
            detected = sum(1 for t in trials if t.p_value is not None and t.p_value < 0.05)
            mean = f"{statistics.fmean(diffs):+.1%}" if diffs else "n/a"
            share = detected / len(trials)
            print(f"{per_arm:>16} | {mean:>15} | {share:.0%} of {len(trials)} runs")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
