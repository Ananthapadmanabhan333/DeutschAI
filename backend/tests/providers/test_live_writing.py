"""The writing evaluation against the real provider APIs (pytest -m provider).

Skipped without keys. Checks that a real model's evaluation fits the rubric and that a clear
case is scored plausibly; how plausible and stable the scores are overall is the job of
``python -m deutschai.evals.writing sanity``.
"""

import pytest

from deutschai.modules.ai.gateway import AIGateway
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.outputs import WritingEvaluation
from deutschai.modules.ai.types import Provider
from deutschai.modules.writing import assess
from deutschai.modules.writing.catalog import catalog
from deutschai.modules.writing.service import variables_for
from tests.providers.test_live_providers import CTX, _route_index, live

pytestmark = pytest.mark.provider
__all__ = ["live"]

TEXT = (
    "Lieber Jonas, danke für die Einladung. Leider ich kann am Samstag nicht kommen, weil ich "
    "muss arbeiten. Wir können am Sonntag treffen? Ich habe Zeit um drei Uhr. Bis bald, Anna"
)


async def test_a_real_evaluation_fits_the_rubric(
    live: tuple[Provider, AIGateway, MemoryLedger],
) -> None:
    provider, gateway, _ = live
    task = catalog().tasks["goethe_a2_party"]
    rubric = catalog().rubric(task.rubric)
    result = await gateway.run(
        "writing.evaluate",
        variables_for(task, rubric, TEXT, "en", ["verb_position"]),
        CTX,
        only_route=_route_index("writing.evaluate", provider),
    )
    assert isinstance(result.output, WritingEvaluation)
    scored = assess.check(rubric, result.output)
    assert [s.id for s in scored] == ["fulfilment", "coherence", "vocabulary", "structures"]
    # Two "weil ich muss"/"Leider ich kann" word-order errors: structures can't be perfect.
    assert next(s for s in scored if s.id == "structures").score < 4
    assert any(e.category == "verb_position" for e in result.output.errors)
    assert "Leider kann ich" in result.output.corrected_text
