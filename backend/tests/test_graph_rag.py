"""Unit tests for the DeutschAI German Linguistic Knowledge Graph & GraphRAG engine."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock

import pytest

from deutschai.modules.tutor.graph_rag import (
    ONTOLOGY_BY_ID,
    ONTOLOGY_EDGES,
    ONTOLOGY_NODES,
    retrieve_knowledge_graph,
    synthesize_roleplay_reply,
    synthesize_tool_with_graph_rag,
)
from deutschai.modules.tutor.scenarios import scenarios
from deutschai.modules.tutor.schemas import (
    Correction,
    ExerciseSet,
    GrammarExplanation,
    SentenceBuilding,
    Translation,
    WordExplanation,
)


def _fake_session() -> AsyncMock:
    """Lightweight AsyncSession mock returning 0 for counts and None/[] for row queries."""
    session = AsyncMock()

    async def _scalar(stmt: object) -> object:
        return 0 if "count(" in str(stmt).lower() else None

    session.scalar = AsyncMock(side_effect=_scalar)
    scalars_result = MagicMock()
    scalars_result.all.return_value = []
    session.scalars = AsyncMock(return_value=scalars_result)
    return session


def test_ontology_integrity() -> None:
    assert len(ONTOLOGY_NODES) >= 15
    assert len(ONTOLOGY_EDGES) >= 18
    for edge in ONTOLOGY_EDGES:
        assert edge.source in ONTOLOGY_BY_ID, f"Unknown edge source: {edge.source}"
        assert edge.target in ONTOLOGY_BY_ID, f"Unknown edge target: {edge.target}"
    levels = {node.level for node in ONTOLOGY_NODES}
    assert {"A1", "A2", "B1", "B2", "C1"}.issubset(levels)


@pytest.mark.asyncio
async def test_retrieve_knowledge_graph_multi_hop() -> None:
    session = _fake_session()
    graph = await retrieve_knowledge_graph(session, "Relativsatz mit Dativ und Passiv", level="B1")
    assert graph.total_ontology_nodes == len(ONTOLOGY_NODES)
    assert graph.total_ontology_edges == len(ONTOLOGY_EDGES)
    node_ids = {n.id for n in graph.nodes}
    assert "relativsaetze" in node_ids
    assert len(graph.edges) >= 1
    assert any(n.hop >= 1 for n in graph.nodes)
    assert "GraphRAG retrieved" in graph.grounding_summary


@pytest.mark.asyncio
async def test_synthesize_all_six_tutor_tools() -> None:
    session = _fake_session()

    res_grammar = await synthesize_tool_with_graph_rag(
        session, "grammar", "Konjunktiv II", level="B1"
    )
    assert isinstance(res_grammar.output, GrammarExplanation)
    assert len(res_grammar.output.rules) >= 2
    assert len(res_grammar.output.exercises) >= 1

    res_correct = await synthesize_tool_with_graph_rag(
        session, "correct", "Ich möchte ein Kaffee bitte.", level="A1"
    )
    assert isinstance(res_correct.output, Correction)
    assert not res_correct.output.is_correct
    assert "einen Kaffee" in res_correct.output.corrected
    assert len(res_correct.output.errors) == 1

    res_word = await synthesize_tool_with_graph_rag(session, "word", "Bahnhof", level="A1")
    assert isinstance(res_word.output, WordExplanation)

    res_translate = await synthesize_tool_with_graph_rag(
        session, "translate", "Obwohl es regnet, gehe ich spazieren.", level="B1"
    )
    assert isinstance(res_translate.output, Translation)
    assert res_translate.output.translation

    res_sentence = await synthesize_tool_with_graph_rag(session, "sentence", "Passiv", level="B1")
    assert isinstance(res_sentence.output, SentenceBuilding)
    assert len(res_sentence.output.sentences) >= 1

    res_ex = await synthesize_tool_with_graph_rag(
        session, "exercises", "Wechselpräpositionen", level="A2"
    )
    assert isinstance(res_ex.output, ExerciseSet)
    assert 3 <= len(res_ex.output.items) <= 6


@pytest.mark.asyncio
async def test_synthesize_roleplay_reply() -> None:
    session = _fake_session()
    scenario = next(iter(scenarios().values()))
    reply, result = await synthesize_roleplay_reply(
        session, scenario, "Ich möchte bitte einen Kaffee und ein Stück Kuchen.", "A1"
    )
    assert "Kaffee" in reply or "bringe" in reply
    assert result.model == "deutschai-graph-rag-v1"
