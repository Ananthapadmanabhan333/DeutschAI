"""AI provider keys must never reach the web, admin or mobile apps.

Keys are read only by the backend (deutschai.modules.ai). This test scans the client apps'
sources, env files and, when present, their built bundles for anything that would put a key in
a browser or on a phone: public env variables for AI keys, provider SDKs as client
dependencies, and strings that look like real keys. If a key is set in this environment, its
exact value is searched for too.
"""

import json
import os
import re
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
CLIENTS = [REPO / "apps" / "web", REPO / "apps" / "admin", REPO / "apps" / "mobile"]
SHARED = [REPO / "packages"]
SKIP_DIRS = {"node_modules", ".turbo", ".git", "coverage"}
TEXT_SUFFIXES = {
    ".ts",
    ".tsx",
    ".js",
    ".mjs",
    ".cjs",
    ".json",
    ".env",
    ".local",
    ".html",
    ".css",
    ".map",
    ".bundle",
    ".hbc",
    ".txt",
    ".example",
}
# Built output, scanned only if it exists (the CI build job runs this after building).
BUILT = [
    REPO / "apps/web/.next/static",
    REPO / "apps/admin/.next/static",
    REPO / "apps/mobile/dist",
]

PUBLIC_AI_VAR = re.compile(
    r"\b(NEXT_PUBLIC|EXPO_PUBLIC|VITE)_[A-Z0-9_]*(OPENAI|GEMINI|GOOGLE_AI|GENAI|ANTHROPIC)"
    r"[A-Z0-9_]*",
)
KEY_SHAPES = {
    "OpenAI key": re.compile(r"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}"),
    "Google API key": re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b"),
}
SDKS = {"openai", "@google/genai", "@google/generative-ai", "@ai-sdk/openai", "@ai-sdk/google"}


def _files(roots: list[Path], *, built: bool = False) -> list[Path]:
    found = []
    for root in roots:
        if not root.exists():
            continue
        for path in root.rglob("*"):
            if not path.is_file() or SKIP_DIRS & set(path.parts):
                continue
            if (not built and ".next" in path.parts) or (not built and "dist" in path.parts):
                continue
            if path.suffix in TEXT_SUFFIXES or path.name.startswith(".env"):
                found.append(path)
    return found


def _read(path: Path) -> str:
    return path.read_bytes().decode("utf-8", errors="ignore")


def test_no_public_env_variable_carries_an_ai_key() -> None:
    hits = [
        f"{path.relative_to(REPO)}: {m.group(0)}"
        for path in _files(CLIENTS + SHARED)
        for m in PUBLIC_AI_VAR.finditer(_read(path))
    ]
    assert hits == []


def test_no_client_depends_on_a_provider_sdk() -> None:
    for client in [*CLIENTS, *sorted((REPO / "packages").glob("*"))]:
        manifest = client / "package.json"
        if not manifest.exists():
            continue
        data = json.loads(manifest.read_text(encoding="utf-8"))
        deps = {**data.get("dependencies", {}), **data.get("devDependencies", {})}
        assert not SDKS & set(deps), f"{manifest.relative_to(REPO)} depends on an AI SDK"


@pytest.mark.parametrize("built", [False, True], ids=["sources", "built bundles"])
def test_nothing_that_looks_like_a_real_key_is_in_client_code(built: bool) -> None:
    files = _files(BUILT, built=True) if built else _files(CLIENTS + SHARED)
    if built and not files:
        pytest.skip("no built client bundles to scan (run the builds first)")
    secrets = [
        os.environ[name]
        for name in (
            "DEUTSCHAI_OPENAI_API_KEY",
            "DEUTSCHAI_GEMINI_API_KEY",
            "OPENAI_API_KEY",
            "GEMINI_API_KEY",
            "GOOGLE_API_KEY",
        )
        if len(os.environ.get(name, "")) >= 20
    ]
    hits = []
    for path in files:
        text = _read(path)
        hits += [
            f"{path.relative_to(REPO)}: {label}"
            for label, pattern in KEY_SHAPES.items()
            if pattern.search(text)
        ]
        hits += [
            f"{path.relative_to(REPO)}: a configured key's value"
            for secret in secrets
            if secret in text
        ]
    assert hits == []
