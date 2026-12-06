"use client";

import { formatRelative } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { FileTextIcon, NotebookPenIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { EXAM_LABELS } from "@/components/writing/labels";
import { useWritingHistory, useWritingTasks, type WritingTask } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

type Filter = "all" | WritingTask["exam"];
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "general", label: "Everyday" },
  { value: "goethe", label: "Goethe-style" },
  { value: "telc", label: "telc-style" },
  { value: "testdaf", label: "TestDaF-style" },
  { value: "osd", label: "ÖSD-style" },
];

export default function WritingPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const tasks = useWritingTasks();
  const shown = (tasks.data ?? []).filter((t) => filter === "all" || t.exam === filter);
  return (
    <>
      <StudioHeader
        icon={NotebookPenIcon}
        title="Writing Studio"
        description="Write in German and get AI feedback: a score on a rubric, corrections, a better version and exercises for what to practise next."
      />
      <p className="mb-8 max-w-prose rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground">
        Scores are practice scores given by AI on DeutschAI&apos;s own rubrics. The exam-style tasks
        and rubrics are modelled on each exam&apos;s writing part but are not official, and no
        examiner has validated the scoring yet. They are not exam results and don&apos;t predict
        them.
      </p>
      <div className="space-y-12">
        <section aria-labelledby="tasks-heading" className="space-y-4">
          <h2 id="tasks-heading" className="text-2xl font-semibold">
            Choose a task
          </h2>
          <div
            role="tablist"
            aria-label="Kind of task"
            className="inline-flex flex-wrap rounded-md border bg-card p-1"
          >
            {FILTERS.map((f) => (
              <button
                key={f.value}
                role="tab"
                type="button"
                aria-selected={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "h-9 rounded-sm px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
                  filter === f.value && "bg-secondary text-secondary-foreground",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div role="tabpanel">
            {tasks.isPending ? (
              <Skeleton className="h-48" />
            ) : tasks.isError ? (
              <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(filter === "all" || filter === "general") && (
                  <li>
                    <Link
                      href="/writing/free"
                      className="flex h-full flex-col gap-2 rounded-lg border border-primary/40 bg-card p-4 hover:border-primary"
                    >
                      <span className="font-semibold">Your own text</span>
                      <span className="text-sm text-muted-foreground">
                        Write about anything: an email, a short text or your opinion. Scored on the
                        everyday rubric.
                      </span>
                    </Link>
                  </li>
                )}
                {shown.map((task) => (
                  <li key={task.id}>
                    <Link
                      href={`/writing/${task.id}`}
                      className="flex h-full flex-col gap-2 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
                    >
                      <span className="text-xs font-medium text-muted-foreground">
                        {EXAM_LABELS[task.exam]}, {task.level}, {task.min_words}–{task.max_words}{" "}
                        words
                      </span>
                      <span className="font-semibold">{task.title.replace(/^.*?: /, "")}</span>
                      <span lang="de" className="line-clamp-3 text-sm text-muted-foreground">
                        {task.prompt_de}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <History />
      </div>
    </>
  );
}

function History() {
  const history = useWritingHistory();
  const items = history.data?.items ?? [];
  return (
    <section aria-labelledby="history-heading" className="max-w-3xl space-y-3">
      <h2 id="history-heading" className="text-2xl font-semibold">
        Your texts
      </h2>
      {history.isPending ? (
        <Skeleton className="h-24" />
      ) : history.isError ? (
        <ErrorState error={history.error} onRetry={() => void history.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing yet. Your scored texts are kept here so you can see how you improve.
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={`/writing/submissions/${item.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
              >
                <FileTextIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {item.parent_id ? "Rewrite, " : ""}
                    {formatRelative(item.created_at)}
                  </span>
                </span>
                <span className="text-sm font-medium tabular-nums">
                  {item.points}/{item.max_points}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
