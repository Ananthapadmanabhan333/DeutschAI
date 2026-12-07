"use client";

import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ArrowRightIcon, BookOpenIcon, NetworkIcon, SearchIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { SceneHost } from "@/components/three/scene-host";
import {
  useKnowledgeGraph,
  type KnowledgeGraphEdge,
  type KnowledgeGraphNode,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const loadGraphScene = () => import("@/components/three/scenes/graph-scene");

const QUICK_TOPICS: { label: string; query: string }[] = [
  { label: "Full A1–C1 Map", query: "" },
  { label: "Akkusativ vs. Dativ", query: "Akkusativ Dativ" },
  { label: "Adjektivdeklination", query: "Adjektivdeklination" },
  { label: "Verben + Präpositionen", query: "Verben mit Präpositionen warten auf teilnehmen" },
  { label: "Modalpartikeln", query: "Modalpartikeln doch mal denn" },
  { label: "Relativsätze", query: "Relativsätze" },
  { label: "Passiv", query: "Passiv" },
  { label: "Konjunktiv II", query: "Konjunktiv II" },
  { label: "Nominalisierung (B2)", query: "Nominalisierung" },
  { label: "Funktionsverbgefüge (C1)", query: "Funktionsverbgefüge" },
  { label: "Falsche Freunde", query: "Falsche Freunde bekommen aktuell" },
];

const RELATION_LABEL: Record<string, string> = {
  PREREQUISITE_OF: "Builds toward",
  GOVERNS_CASE: "Governs case",
  CONTRASTS_WITH: "Contrasts with",
  COMMON_MISTAKE_FOR: "Frequent trap for",
  CURRICULUM_LINK: "Curriculum link",
};

export function KnowledgeGraphPanel() {
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const graph = useKnowledgeGraph(query);

  const nodes = graph.data?.nodes ?? [];
  const edges = graph.data?.edges ?? [];
  const vocab = graph.data?.vocabulary ?? [];
  const activeNode = nodes.find((n) => n.id === selectedId) ?? nodes[0] ?? null;

  const connectedEdges = activeNode
    ? edges.filter((e) => e.source === activeNode.id || e.target === activeNode.id)
    : [];

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSelectedId(null);
    setQuery(draft.trim());
  }

  function chooseQuickTopic(q: string) {
    setDraft(q);
    setQuery(q);
    setSelectedId(null);
  }

  return (
    <section
      aria-labelledby="graph-rag-heading"
      className="space-y-5 rounded-3xl border bg-card p-6 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <NetworkIcon className="size-4" aria-hidden />
            </span>
            <h2 id="graph-rag-heading" className="text-2xl font-semibold">
              German Linguistic Knowledge Graph
            </h2>
            <Badge variant="outline" className="font-mono text-[11px]">
              GraphRAG
            </Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Every tutor answer traverses our curated A1–C1 German grammar graph and live dictionary
            before replying. Explore how cases, tenses, word order, and vocabulary connect in 3D.
          </p>
        </div>

        {graph.data && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border bg-muted/50 px-3 py-1 font-medium">
              {graph.data.total_vocabulary_count} verified words
            </span>
            <span className="rounded-full border bg-muted/50 px-3 py-1 font-medium">
              {graph.data.total_grammar_topics_count} grammar topics
            </span>
            <span className="rounded-full border bg-muted/50 px-3 py-1 font-medium">
              {graph.data.total_ontology_nodes} nodes · {graph.data.total_ontology_edges} relations
            </span>
          </div>
        )}
      </div>

      {/* Query input + quick topic pills */}
      <div className="space-y-3">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Search a German rule, sentence, or word (e.g. Relativsatz, obwohl, Termin)…"
              aria-label="Search German Knowledge Graph"
              className="pl-9"
            />
          </div>
          <Button type="submit" size="sm" className="h-10 rounded-full px-5">
            Explore graph
          </Button>
        </form>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Suggested grammar topics">
          {QUICK_TOPICS.map((topic) => {
            const active = query === topic.query;
            return (
              <button
                key={topic.label}
                type="button"
                onClick={() => chooseQuickTopic(topic.query)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                {topic.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive 3D Knowledge Graph Constellation + Node Inspector */}
      {graph.isPending ? (
        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <Skeleton className="h-[360px] rounded-2xl" />
          <Skeleton className="h-[360px] rounded-2xl" />
        </div>
      ) : graph.isError ? (
        <p className="rounded-2xl border bg-muted/40 p-4 text-sm text-muted-foreground">
          Knowledge graph preview is temporarily unavailable. You can still use all AI Tutor tools
          below.
        </p>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          {/* 3D Constellation Viewer with accessible 2D fallback */}
          <div className="relative h-[360px] overflow-hidden rounded-2xl border bg-[#122720]">
            <SceneHost
              load={loadGraphScene}
              decorative={false}
              sceneProps={{
                nodes,
                edges,
                selectedId: activeNode?.id ?? null,
                onSelect: setSelectedId,
              }}
              fallback={
                <Graph2DFallback
                  nodes={nodes}
                  edges={edges}
                  selectedId={activeNode?.id ?? null}
                  onSelect={setSelectedId}
                />
              }
              className="h-full w-full"
            />
            <div className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-sidebar/85 px-3 py-1 text-[11px] text-sidebar-foreground shadow-sm">
              Click any orbiting German node to inspect relations
            </div>
          </div>

          {/* Selected Node Inspector */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-background/70 p-5">
            {activeNode ? (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{activeNode.level}</Badge>
                    <Badge variant="outline" className="capitalize">
                      {activeNode.kind}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {activeNode.hop === 0 ? "Direct match" : `${activeNode.hop}-hop relation`}
                    </span>
                  </div>
                  <h3 lang="de" className="font-heading text-xl font-semibold">
                    {activeNode.german_term}
                  </h3>
                  <p className="text-xs font-medium text-muted-foreground">{activeNode.label}</p>
                </div>

                <p className="text-sm leading-relaxed text-foreground/90">{activeNode.summary}</p>

                {connectedEdges.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Connected in GraphRAG ({connectedEdges.length})
                    </p>
                    <ul className="space-y-1.5">
                      {connectedEdges.slice(0, 4).map((edge) => {
                        const neighborId =
                          edge.source === activeNode.id ? edge.target : edge.source;
                        const neighbor = nodes.find((n) => n.id === neighborId);
                        if (!neighbor) return null;
                        return (
                          <li key={`${edge.source}-${edge.target}-${edge.relation}`}>
                            <button
                              type="button"
                              onClick={() => setSelectedId(neighbor.id)}
                              className="flex w-full items-center justify-between gap-2 rounded-xl border bg-card px-3 py-2 text-left text-xs transition-colors hover:border-primary/50"
                            >
                              <span className="min-w-0">
                                <span className="block font-medium text-foreground">
                                  <span className="text-muted-foreground">
                                    {RELATION_LABEL[edge.relation] ?? edge.relation}:
                                  </span>{" "}
                                  <span lang="de">{neighbor.german_term}</span>
                                </span>
                                <span className="block truncate text-[11px] text-muted-foreground">
                                  {edge.note}
                                </span>
                              </span>
                              <ArrowRightIcon
                                className="size-3.5 shrink-0 text-muted-foreground"
                                aria-hidden
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Select a node to inspect its German grammar rules and links.
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button asChild size="sm" className="rounded-full">
                <Link href="/tutor/ask?tool=grammar">
                  <SparklesIcon className="mr-1.5 size-3.5" aria-hidden />
                  Explain with Tutor
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link href="/tutor/ask?tool=exercises">
                  <BookOpenIcon className="mr-1.5 size-3.5" aria-hidden />
                  Practice drills
                </Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hydrated Live A1-C1 Vocabulary Matches */}
      {vocab.length > 0 && (
        <div className="space-y-2.5 border-t pt-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Grounded German Dictionary Entries
            </h3>
            <Link
              href="/vocabulary"
              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              Browse full A1–C1 lexicon →
            </Link>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {vocab.slice(0, 8).map((item) => (
              <li
                key={`${item.level}-${item.lemma}`}
                className="rounded-xl border bg-background/70 p-3 text-xs"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span lang="de" className="font-heading text-sm font-semibold">
                    {item.article ? (
                      <span className="font-normal text-muted-foreground">{item.article} </span>
                    ) : null}
                    {item.lemma}
                  </span>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold">
                    {item.level}
                  </span>
                </div>
                <p className="mt-0.5 text-muted-foreground">{item.meaning}</p>
                {item.example_de && (
                  <p
                    lang="de"
                    className="mt-1.5 line-clamp-2 text-[11px] italic text-foreground/80"
                  >
                    „{item.example_de}“
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Accessible 2D Constellation Fallback shown under reduced motion, SSR, or without WebGL. */
function Graph2DFallback({
  nodes,
  edges,
  selectedId,
  onSelect,
}: {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto bg-[#122720] p-5 text-[#F7F2E9]">
      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wider text-[#D7B56D] uppercase">
          A1–C1 Linguistic Graph ({nodes.length} nodes · {edges.length} links)
        </p>
        <div className="flex flex-wrap gap-2">
          {nodes.map((node) => {
            const active = node.id === selectedId;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => onSelect(node.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs transition-colors",
                  active
                    ? "border-[#D7B56D] bg-[#D7B56D] font-semibold text-[#122720]"
                    : "border-[#F7F2E9]/20 bg-[#173C30]/80 text-[#F7F2E9] hover:border-[#D7B56D]/60",
                )}
              >
                <span className="mr-1.5 font-mono text-[10px] opacity-80">{node.level}</span>
                <span lang="de">{node.german_term}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-4 text-[11px] text-[#DCE7DB]/80">
        Select any topic pill to inspect connected German rules and examples.
      </p>
    </div>
  );
}
