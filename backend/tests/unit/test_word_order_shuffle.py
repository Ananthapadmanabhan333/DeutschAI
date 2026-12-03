"""The learner's shuffled tokens must never already be a correct order, ignoring case,
because the scorer compares orders ignoring case."""

import uuid

import pytest

from deutschai.modules.content.api import shuffled_tokens
from deutschai.modules.content.models import Question


def _question(tokens: list[str], accepted: list[list[str]], seed: int) -> Question:
    return Question(
        id=uuid.UUID(int=seed),
        payload={"tokens": tokens},
        answer={"accepted_orders": accepted},
    )


def _reveals(order: list[str], accepted: list[list[str]]) -> bool:
    return [t.casefold() for t in order] in [[t.casefold() for t in a] for a in accepted]


def test_a_shuffle_never_shows_an_accepted_order_in_another_case() -> None:
    # From the A1 course: an alternative order differs from the tokens only in case.
    tokens = ["Meine", "Eltern", "wohnen", "in", "Kochi"]
    accepted = [tokens, ["In", "Kochi", "wohnen", "meine", "Eltern"]]
    for seed in range(2000):
        shown = shuffled_tokens(_question(tokens, accepted, seed))
        assert sorted(shown) == sorted(tokens)
        assert not _reveals(shown, accepted), seed


@pytest.mark.parametrize("seed", range(50))
def test_two_tokens_with_both_orders_accepted_still_return_the_tokens(seed: int) -> None:
    # Every order is correct; there is nothing to hide, but the call must not fail.
    shown = shuffled_tokens(_question(["Ja", "gut"], [["Ja", "gut"], ["gut", "ja"]], seed))
    assert sorted(shown) == ["Ja", "gut"]


def test_the_shuffle_is_stable_for_a_question() -> None:
    tokens = ["Ich", "gehe", "heute", "ins", "Kino"]
    question = _question(tokens, [tokens], 42)
    assert shuffled_tokens(question) == shuffled_tokens(question)
