"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { IconTile } from "@deutschai/ui/icon-tile";
import { Input } from "@deutschai/ui/input";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ChevronRightIcon, SearchIcon, SparklesIcon, SpellCheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { fold } from "@/components/app-shell/app-search";
import { SentenceBracketLab } from "@/components/learning/sentence-bracket-lab";
import { topicIcon } from "@/components/learning/topic-icon";
import { SceneHost } from "@/components/three/scene-host";
import type { GrammarCaseId, GrammarRoomSceneProps } from "@/components/three/scenes/grammar-room-scene";
import { useGrammarTopics, type CefrLevel } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { AudioManager } from "@/lib/universe";
import { cn } from "@/lib/utils";

const loadGrammarRoom = () => import("@/components/three/scenes/grammar-room-scene");

const CASE_INFO: Record<
  GrammarCaseId,
  { title: string; role: string; articles: string; exampleDe: string; exampleEn: string; color: string }
> = {
  nominativ: {
    title: "Nominativ",
    role: "Subject (Who / What acts)",
    articles: "der · die · das · die (Pl.)",
    exampleDe: "Der Student lernt im 3D-Raum.",
    exampleEn: "The student learns in the 3D room.",
    color: "#38BDF8",
  },
  akkusativ: {
    title: "Akkusativ",
    role: "Direct Object (Masculine shifts der → den)",
    articles: "den · die · das · die (Pl.)",
    exampleDe: "Ich sehe den neuen Lehrer.",
    exampleEn: "I see the new teacher.",
    color: "#3B82F6",
  },
  dativ: {
    title: "Dativ",
    role: "Indirect Object (To / For whom)",
    articles: "dem · der · dem · den (+n)",
    exampleDe: "Ich helfe dem Freund bei der Grammatik.",
    exampleEn: "I help the friend with grammar.",
    color: "#8B5CF6",
  },
  genitiv: {
    title: "Genitiv",
    role: "Possession & Formal Relation",
    articles: "des (+s/es) · der · des (+s/es) · der",
    exampleDe: "Das Dach des Gebäudes leuchtet golden.",
    exampleEn: "The roof of the building glows gold.",
    color: "#D7B56D",
  },
};

const GRAMMAR_CATEGORIES = [
  { id: "all", label: "All Categories", terms: [] },
  { id: "articles", label: "Articles", terms: ["article", "artikel", "der", "die", "das", "gender", "ein", "kein"] },
  { id: "nominativ", label: "Nominativ", terms: ["nominativ", "nominative", "subject"] },
  { id: "akkusativ", label: "Akkusativ", terms: ["akkusativ", "accusative", "direct object"] },
  { id: "dativ", label: "Dativ", terms: ["dativ", "dative", "indirect object"] },
  { id: "genitiv", label: "Genitiv", terms: ["genitiv", "genitive", "possession"] },
  { id: "verbs", label: "Verb Conjugation", terms: ["verb", "conjugat", "konjug", "sein", "haben", "separable", "reflexiv"] },
  { id: "structure", label: "Sentence Structure", terms: ["word order", "sentence", "satz", "klammer", "position", "question"] },
  { id: "modals", label: "Modal Verbs", terms: ["modal", "können", "müssen", "wollen", "dürfen", "sollen"] },
  { id: "prepositions", label: "Prepositions", terms: ["preposition", "präposition", "wechsel", "two-way"] },
  { id: "tenses", label: "Tenses", terms: ["tense", "perfect", "perfekt", "past", "präteritum", "futur", "present"] },
  { id: "clauses", label: "Subordinate Clauses", terms: ["clause", "nebensatz", "weil", "dass", "wenn", "obwohl", "relative", "conjunction"] },
] as const;

export default function GrammarAcademyPage() {
  const topics = useGrammarTopics();
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const [category, setCategory] = useState<string>("all");
  const [activeCase, setActiveCase] = useState<GrammarCaseId>("nominativ");

  const items = topics.data?.items ?? [];
  const levels = [...new Set(items.map((t) => t.cefr_level))].sort() as CefrLevel[];
  const needle = fold(q.trim());
  const activeCat = GRAMMAR_CATEGORIES.find((c) => c.id === category) ?? GRAMMAR_CATEGORIES[0];

  const shown = items.filter((t) => {
    const haystack = fold(`${t.slug} ${t.title} ${t.summary.en ?? ""}`);
    const matchLevel = !level || t.cefr_level === level;
    const matchQuery = !needle || haystack.includes(needle);
    const matchCat =
      activeCat.id === "all" || activeCat.terms.some((term) => haystack.includes(fold(term)));
    return matchLevel && matchQuery && matchCat;
  });

  const caseSpec = CASE_INFO[activeCase];
  const sceneProps: GrammarRoomSceneProps = {
    activeCase,
    onSelectCase: (c) => {
      AudioManager.playCue("select");
      setActiveCase(c);
    },
  };

  return (
    <div className="space-y-6">
      {/* Live 3D Grammar Architecture Room */}
      <section
        aria-label="3D Interactive Grammar Chamber"
        className="relative overflow-hidden rounded-3xl border border-violet-400/30 bg-[#0C0E18] shadow-2xl"
      >
        <div className="h-[340px] w-full sm:h-[380px]">
          <SceneHost
            load={loadGrammarRoom}
            decorative={false}
            sceneProps={sceneProps}
            fallback={
              <div className="flex size-full flex-col items-center justify-center bg-[#0C0E18] p-6 text-center text-[#F4F7FB]">
                <p className="text-xs font-semibold tracking-[0.2em] text-violet-300 uppercase">
                  3D Grammar Chamber
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold">{caseSpec.title}</p>
              </div>
            }
            className="size-full"
          />
        </div>

        {/* Floating Holographic Case Inspector */}
        <div className="holo-pod absolute top-4 left-4 z-10 max-w-sm rounded-2xl p-4">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-violet-300 uppercase">
            <SparklesIcon className="size-3" aria-hidden />
            3D Case Pillar · Click Pillars to Orbit
          </span>
          <h1 className="mt-1 font-heading text-2xl font-semibold text-[#F4F7FB]">
            Grammar Room · <span style={{ color: caseSpec.color }}>{caseSpec.title}</span>
          </h1>
          <p className="mt-1 text-xs text-[#9AA7BD]">{caseSpec.role}</p>
          <p className="mt-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 font-mono text-xs text-[#F4F7FB]">
            {caseSpec.articles}
          </p>
          <p lang="de" className="mt-2 text-xs font-medium text-[#D7B56D]">
            “{caseSpec.exampleDe}”
          </p>
          <p className="text-[11px] text-[#9AA7BD]">{caseSpec.exampleEn}</p>
        </div>

        {/* Floating Case Pillar Selector Buttons */}
        <div className="holo-dock absolute right-4 bottom-4 z-10 flex flex-wrap gap-1 rounded-full p-1">
          {(["nominativ", "akkusativ", "dativ", "genitiv"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                AudioManager.playCue("select");
                setActiveCase(c);
              }}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors",
                activeCase === c
                  ? "bg-violet-500 text-white"
                  : "text-[#9AA7BD] hover:text-[#F4F7FB]",
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      <SentenceBracketLab />

      <div className="space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
          <div className="relative lg:w-96">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search grammar topics"
              aria-label="Search grammar topics"
              className="h-11 rounded-full pl-10"
            />
          </div>
          {levels.length > 1 && (
            <div role="group" aria-label="Filter by level" className="flex flex-wrap gap-2">
              {[null, ...levels].map((l) => (
                <button
                  key={l ?? "all"}
                  type="button"
                  aria-pressed={level === l}
                  onClick={() => setLevel(l)}
                  className={cn(
                    "h-10 min-w-14 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input",
                    l && "font-heading font-semibold",
                    level === l &&
                      "border-primary bg-primary text-primary-foreground hover:border-primary",
                  )}
                >
                  {l ?? "All levels"}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 11 Interactive Grammar Category Filters */}
        <div
          role="group"
          aria-label="Filter by grammar category"
          className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap"
        >
          {GRAMMAR_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat.id)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-sky-400/60 bg-sky-500/20 text-[#F4F7FB]"
                    : "bg-card text-muted-foreground hover:border-sky-400/40 hover:text-foreground",
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {topics.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only">Loading topics</span>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : topics.isError ? (
        <ErrorState
          error={topics.error}
          onRetry={() => void topics.refetch()}
          retrying={topics.isFetching}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={SpellCheckIcon}
          title="No topics yet"
          description="Grammar topics appear here once they're reviewed and published."
        />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={SearchIcon}
          title="No topics match"
          description={`Nothing matches “${q.trim() || activeCat.label}”. Try a German word such as Akkusativ, or clear filters.`}
        />
      ) : (
        <div className="space-y-10" aria-live="polite">
          {levels
            .filter((l) => shown.some((t) => t.cefr_level === l))
            .map((l) => (
              <section key={l} aria-labelledby={`level-${l}`}>
                <h2 id={`level-${l}`} className="mb-4 text-2xl font-semibold">
                  {l}{" "}
                  <span className="font-sans text-base font-normal text-muted-foreground">
                    {levelNames[l]}
                  </span>
                </h2>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shown
                    .filter((t) => t.cefr_level === l)
                    .map((topic) => (
                      <li key={topic.id}>
                        <Link
                          href={`/grammar/${topic.id}`}
                          className="holo-pod group flex h-full flex-col gap-3 rounded-2xl p-5 transition-all hover:-translate-y-0.5 hover:border-sky-400/60"
                        >
                          <span className="flex items-start justify-between">
                            <IconTile icon={topicIcon(topic.slug)} tone="sage" />
                            <ChevronRightIcon
                              className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#38BDF8]"
                              aria-hidden
                            />
                          </span>
                          <span className="font-heading text-xl leading-snug font-semibold">
                            {topic.title}
                          </span>
                          <span className="line-clamp-2 text-sm text-muted-foreground">
                            {topic.summary.en}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
        </div>
      )}
    </div>
  );
}
