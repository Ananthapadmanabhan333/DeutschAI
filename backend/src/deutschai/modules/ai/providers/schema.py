"""JSON-schema helpers for structured output."""

import copy
from typing import Any


def strict_json_schema(schema: dict[str, Any]) -> dict[str, Any]:
    """OpenAI's strict mode needs every object closed and every property required.

    Output models are written that way already (no defaults, ``extra="forbid"``); this also
    drops keywords strict mode rejects, such as ``default``.
    """
    result = copy.deepcopy(schema)

    def visit(node: Any) -> None:
        if isinstance(node, dict):
            node.pop("default", None)
            if node.get("type") == "object" and "properties" in node:
                node["additionalProperties"] = False
                node["required"] = list(node["properties"])
            for value in node.values():
                visit(value)
        elif isinstance(node, list):
            for item in node:
                visit(item)

    visit(result)
    return result
