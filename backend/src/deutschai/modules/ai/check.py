"""Check every configured AI route from the command line (costs a fraction of a cent).

    uv run --env-file .env python -m deutschai.modules.ai.check

Calls each route of system.connectivity_check once with the noun "Haus" and prints whether a
valid answer came back. Calls are not written to the ledger (no database needed).
"""

import asyncio
import sys

from deutschai.modules.ai import build_providers
from deutschai.modules.ai.catalog import Catalog
from deutschai.modules.ai.gateway import AIGateway, CallContext
from deutschai.modules.ai.ledger import MemoryLedger
from deutschai.modules.ai.limits import MemoryLimits
from deutschai.modules.ai.prompts import PromptRegistry
from deutschai.platform.config import get_settings
from deutschai.platform.errors import AppError


async def main() -> int:
    settings = get_settings()
    providers = build_providers(settings)
    if not providers:
        print("No provider key is set (DEUTSCHAI_GEMINI_API_KEY, DEUTSCHAI_OPENAI_API_KEY).")
        return 1
    gateway = AIGateway(
        settings=settings,
        catalog=Catalog.load(),
        prompts=PromptRegistry.load(),
        providers=providers,
        limits=MemoryLimits(),
        ledger=MemoryLedger(),
    )
    task = gateway.catalog.task("system.connectivity_check")
    failures = 0
    try:
        for index, route in gateway.routes(task, include_unapproved=True):
            try:
                result = await gateway.run(
                    task.name, {"noun": "Haus"}, CallContext(feature="cli.check"), only_route=index
                )
                print(
                    f"OK    {route.key:32} {result.output}  {result.latency_ms} ms  "
                    f"~${result.estimated_cost_usd:.6f}"
                )
            except AppError as exc:
                failures += 1
                print(f"FAIL  {route.key:32} {exc.code}")
        skipped = [r.key for r in task.routes if r.provider not in providers]
        for key in skipped:
            print(f"SKIP  {key:32} no key configured")
    finally:
        await gateway.aclose()
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
