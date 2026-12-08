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
import { useGrammarTopics, type CefrLevel } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { cn } from "@/lib/utils";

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

const DIFFICULTY_BY_LEVEL: Record<CefrLevel, string> = {
  A1: "Foundation",
  A2: "Core",
  B1: "Intermediate",
  B2: "Upper",
  C1: "Advanced",
  C2: "Mastery",
};

export default function GrammarAcademyPage() {
  const topics = useGrammarTopics();
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const [category, setCategory] = useState<string>("all");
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

  return (
    <div className="space-y-7">
      <header className="aaa-surface rounded-3xl p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-stamp/18 text-stamp sm:grid">
            <SpellCheckIcon className="size-6" aria-hidden />
          </span>
          <div className="space-y-2">
            <span className="aaa-gold-pill inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-semibold tracking-[0.16em] uppercase">
              <SparklesIcon className="size-3" aria-hidden />
              Interactive Grammar Explorer · 11 Categories
            </span>
            <h1 className="font-heading text-3xl font-semibold text-[#F7F2E9] sm:text-4xl">
              Grammar Academy
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#DCE7DB]/85">
              Master German grammar step by step. Filter by CEFR tier or grammatical category,
              inspect plain-English rules, exceptions and examples, and drill each concept live.
            </p>
          </div>
        </div>
      </header>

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

        {/* 11 Grammar Category Filters */}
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
                    ? "border-stamp bg-sidebar text-stamp shadow-sm"
                    : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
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
          description={
            q.trim()
              ? `Nothing matches “${q.trim()}”. Try a German word such as Akkusativ, or clear the category filter.`
              : `No published topics in ${activeCat.label} for this level yet. Try selecting All Categories.`
          }
        />
      ) : (
        <div className="space-y-12" aria-live="polite">
          {levels
            .filter((l) => shown.some((t) => t.cefr_level === l))
            .map((l) => (
              <section key={l} aria-labelledby={`level-${l}`}>
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <h2 id={`level-${l}`} className="text-2xl font-semibold">
                    {l}{" "}
                    <span className="font-sans text-base font-normal text-muted-foreground">
                      {levelNames[l]}
                    </span>
                  </h2>
                  <span className="rounded-full border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                    {DIFFICULTY_BY_LEVEL[l]}
                  </span>
                </div>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {shown
                    .filter((t) => t.cefr_level === l)
                    .map((topic) => (
                      <li key={topic.id}>
                        <Link
                          href={`/grammar/${topic.id}`}
                          className="aaa-card group flex h-full flex-col gap-3 rounded-2xl p-5 hover:border-primary/45 hover:shadow-raised motion-safe:hover:-translate-y-0.5"
                        >
                          <span className="flex items-start justify-between">
                            <IconTile icon={topicIcon(topic.slug)} tone="sage" />
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                              <span className="rounded-full bg-secondary px-2 py-0.5 font-heading text-[11px] font-semibold text-secondary-foreground">
                                {topic.cefr_level}
                              </span>
                              <ChevronRightIcon
                                className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                                aria-hidden
                              />
                            </span>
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
