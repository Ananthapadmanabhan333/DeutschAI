"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { IconTile } from "@deutschai/ui/icon-tile";
import { Input } from "@deutschai/ui/input";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ChevronRightIcon, SearchIcon, SpellCheckIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { fold } from "@/components/app-shell/app-search";
import { SentenceBracketLab } from "@/components/learning/sentence-bracket-lab";
import { topicIcon } from "@/components/learning/topic-icon";
import { useGrammarTopics, type CefrLevel } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { cn } from "@/lib/utils";

export default function GrammarAcademyPage() {
  const topics = useGrammarTopics();
  const [q, setQ] = useState("");
  const [level, setLevel] = useState<CefrLevel | null>(null);
  const items = topics.data?.items ?? [];
  const levels = [...new Set(items.map((t) => t.cefr_level))].sort() as CefrLevel[];
  const needle = fold(q.trim());
  const shown = items.filter(
    (t) =>
      (!level || t.cefr_level === level) &&
      (!needle || fold(`${t.title} ${t.summary.en ?? ""}`).includes(needle)),
  );
  return (
    <>
      <header className="mb-8 flex items-start gap-4">
        <IconTile icon={SpellCheckIcon} tone="sage" size="lg" className="hidden sm:inline-grid" />
        <div>
          <h1 className="text-3xl font-semibold sm:text-[2.5rem]">Grammar Academy</h1>
          <p className="mt-1.5 max-w-xl text-muted-foreground">
            Master German grammar step by step. Each topic explains one rule in plain English, with
            examples and a short drill.
          </p>
        </div>
      </header>

      <SentenceBracketLab />

      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center">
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
          description={`Nothing matches “${q.trim()}”. Try a German word such as Akkusativ, or an English one such as plural.`}
        />
      ) : (
        <div className="space-y-12" aria-live="polite">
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
                          className="group flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
                        >
                          <span className="flex items-start justify-between">
                            <IconTile icon={topicIcon(topic.slug)} tone="sage" />
                            <ChevronRightIcon
                              className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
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
    </>
  );
}
