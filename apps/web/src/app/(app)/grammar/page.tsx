"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { SpellCheckIcon } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/app-shell/page-header";
import { ListSkeleton } from "@/components/learner/list-skeleton";
import { useGrammarTopics } from "@/lib/api/queries";

export default function GrammarAcademyPage() {
  const topics = useGrammarTopics();
  const items = topics.data?.items ?? [];
  const levels = [...new Set(items.map((t) => t.cefr_level))].sort();
  return (
    <>
      <PageHeader
        title="Grammar Academy"
        description="Each topic explains one rule in plain English, with examples and a short drill."
      />
      {topics.isPending ? (
        <ListSkeleton rows={5} label="Loading topics" />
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
      ) : (
        <div className="space-y-10">
          {levels.map((level) => (
            <section key={level} aria-labelledby={`level-${level}`}>
              <h2 id={`level-${level}`} className="mb-3 font-heading text-2xl font-semibold">
                {level}
              </h2>
              <ul className="grid gap-3 md:grid-cols-2">
                {items
                  .filter((t) => t.cefr_level === level)
                  .map((topic) => (
                    <li key={topic.id}>
                      <Link
                        href={`/grammar/${topic.id}`}
                        className="flex h-full flex-col gap-1 rounded-lg border bg-card px-4 py-3 hover:border-input"
                      >
                        <span className="font-semibold">{topic.title}</span>
                        <span className="text-sm text-muted-foreground">{topic.summary.en}</span>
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
