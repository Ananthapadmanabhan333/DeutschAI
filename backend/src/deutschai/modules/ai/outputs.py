"""Structured output models, by the name tasks.yaml uses.

Write them closed (``extra="forbid"``) with every field required and no defaults, so the same
JSON schema works for OpenAI's strict mode and for Gemini. Answers are validated against these
models; an invalid answer gets one repair attempt, then the next route.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Output(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ConnectivityCheck(Output):
    article: Literal["der", "die", "das"]
    english: str = Field(min_length=1, max_length=60)


OUTPUT_MODELS: dict[str, type[Output]] = {
    "ConnectivityCheck": ConnectivityCheck,
}
