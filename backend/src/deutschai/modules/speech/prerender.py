"""Generates the model audio of every sentence and task prompt in exercises.yaml into the
shared cache, so learners never wait for the first play (docs/SPEAKING.md).

    uv run --env-file .env python -m deutschai.modules.speech.prerender

Calls the text-to-speech provider once for each text not yet cached (about $0.0004 each with
gemini-3.8-flash-lite-tts at 4 December 2026 prices). Run it after changing exercises.yaml,
the speech.synthesize prompt or its voice.
"""

import asyncio
import sys

from deutschai.modules.ai import CallContext, build_providers
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.modules.speech.catalog import catalog
from deutschai.modules.speech.service import cached_speech
from deutschai.platform.config import get_settings
from deutschai.platform.storage import build_object_store


async def main() -> int:
    settings = get_settings()
    store = build_object_store(settings, settings.speech_bucket)
    gateway = AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=build_providers(settings),
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    cat = catalog()
    texts = [s for st in cat.sets for s in st.sentences] + [t.prompt_de for t in cat.tasks]
    ctx = CallContext(feature="speech.prerender")
    try:
        for i, text in enumerate(dict.fromkeys(texts), 1):
            audio, _ = await cached_speech(gateway, store, text, ctx)
            print(f"{i:3d}/{len(texts)} {len(audio):7d} bytes  {text}")
    finally:
        await gateway.aclose()
    spent = sum(c.estimated_cost_usd for c in gateway.ledger.calls)  # type: ignore[attr-defined]
    print(f"done; generated now for an estimated ${spent:.4f}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
