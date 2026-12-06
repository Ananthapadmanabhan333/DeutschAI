"use client";

import { formatRelative, mistakeCategoryLabels } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deutschai/ui/dialog";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { ArrowLeftIcon, CheckIcon, PencilLineIcon, Trash2Icon, XIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { AiNote } from "@/components/tutor/answer-view";
import { MarkedSentence } from "@/components/tutor/correction-view";
import { PracticeList } from "@/components/tutor/practice";
import { ASSESSMENT_LABELS, EXAM_LABELS } from "@/components/writing/labels";
import { RubricDetails } from "@/components/writing/rubric-details";
import {
  useDeleteSubmission,
  useWritingSubmission,
  type WritingSubmission,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export default function SubmissionPage() {
  const { id } = useParams<{ id: string }>();
  const submission = useWritingSubmission(id);
  if (submission.isPending) return <PageSkeleton />;
  if (submission.isError)
    return (
      <ErrorState
        title="This text didn't load"
        error={submission.error}
        onRetry={() => void submission.refetch()}
      />
    );
  return <Result data={submission.data} />;
}

function Result({ data }: { data: WritingSubmission }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const remove = useDeleteSubmission();
  const task = data.task;
  const delta = data.previous_points === null ? null : data.score.points - data.previous_points;
  return (
    <>
      <Link
        href="/writing"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        Writing
      </Link>
      <PageHeader
        title={task.title.replace(/^.*?: /, "")}
        description={`${EXAM_LABELS[task.exam]} task, level ${task.level}, written ${formatRelative(data.created_at)}.`}
        actions={
          <div className="flex gap-2">
            <Button asChild>
              <Link href={`/writing/${task.id}?parent=${data.id}`}>
                <PencilLineIcon aria-hidden />
                Rewrite it
              </Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Delete this text"
              onClick={() => setDeleting(true)}
            >
              <Trash2Icon aria-hidden />
            </Button>
          </div>
        }
      />

      <div className="max-w-3xl space-y-10">
        <section
          aria-labelledby="score-heading"
          className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
        >
          <h2 id="score-heading" className="sr-only">
            Score
          </h2>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <ProgressRing
              value={data.score.percent}
              size={84}
              thickness={7}
              tone="stamp"
              label="Score"
              valueText={`${data.score.points} of ${data.score.max_points} points, ${data.score.percent}%`}
            >
              <span className="text-base font-semibold tabular-nums">{data.score.percent}%</span>
            </ProgressRing>
            <p className="font-heading text-4xl font-semibold tabular-nums">
              {data.score.points}
              <span className="text-xl text-muted-foreground">/{data.score.max_points}</span>
            </p>
            {delta !== null && (
              <p
                className={cn(
                  "text-sm font-medium",
                  delta > 0 ? "text-success" : delta < 0 ? "text-warning" : "text-muted-foreground",
                )}
              >
                {delta === 0 ? "Same as" : `${delta > 0 ? "+" : ""}${delta} points against`} your
                earlier version
              </p>
            )}
          </div>
          {data.score.off_task && (
            <p
              role="note"
              className="rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm"
            >
              This text doesn&apos;t address the task, so it scores 0 points. The scores by
              criterion below still show how your German itself did.
            </p>
          )}
          <p className="text-sm text-muted-foreground">{data.score.note}</p>
          <p>{data.summary}</p>
          <p className="text-sm text-muted-foreground">
            Level shown: <span className="font-medium text-foreground">{data.level_estimate}</span>.{" "}
            {data.level_estimate_note} {data.length.words} words
            {data.length.within
              ? `, within the ${data.length.min_words}–${data.length.max_words} asked for.`
              : `; the task asks for ${data.length.min_words}–${data.length.max_words}.`}
          </p>
          <AiNote model={data.model} report={{ feature: "writing", sourceId: data.id }} />
        </section>

        <section aria-labelledby="criteria-heading" className="space-y-3">
          <h2 id="criteria-heading" className="text-2xl font-semibold">
            Scores by criterion
          </h2>
          <ul className="divide-y rounded-2xl border bg-card shadow-card">
            {data.criteria.map((c) => (
              <li key={c.id} className="space-y-1.5 px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-medium">{c.name}</p>
                  <p className="font-heading text-lg font-semibold tabular-nums">
                    {c.score}/{c.max}
                  </p>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  <div
                    className="h-full rounded-full bg-stamp"
                    style={{ width: `${(100 * c.score) / c.max}%` }}
                  />
                </div>
                <p className="text-sm text-muted-foreground">{c.band}</p>
                <p className="text-sm">{c.justification}</p>
              </li>
            ))}
          </ul>
          <ul className="flex flex-wrap gap-2 text-sm" aria-label="By assessment category">
            {Object.entries(data.categories).map(([category, percent]) => (
              <li key={category} className="rounded-full border bg-card px-3 py-1 shadow-card">
                {ASSESSMENT_LABELS[category] ?? category}: {percent}%
              </li>
            ))}
          </ul>
        </section>

        {data.content_points.length > 0 && (
          <section aria-labelledby="points-heading" className="space-y-3">
            <h2 id="points-heading" className="text-2xl font-semibold">
              Content points
            </h2>
            <ul className="space-y-2">
              {data.content_points.map((point) => (
                <li key={point.point} className="flex gap-2">
                  {point.addressed ? (
                    <CheckIcon
                      className="mt-0.5 size-4 shrink-0 text-success"
                      aria-label="Covered"
                    />
                  ) : (
                    <XIcon
                      className="mt-0.5 size-4 shrink-0 text-destructive"
                      aria-label="Missing"
                    />
                  )}
                  <span>
                    <span lang="de" className="font-medium">
                      {point.point}
                    </span>
                    <span className="block text-sm text-muted-foreground">{point.comment}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="corrected-heading" className="space-y-3">
          <h2 id="corrected-heading" className="text-2xl font-semibold">
            Your text, corrected
          </h2>
          <div className="rounded-2xl border bg-card p-5 shadow-card">
            <MarkedSentence original={data.text} corrected={data.corrected_text} />
          </div>
          {data.errors.length > 0 && (
            <ol className="space-y-3">
              {data.errors.map((error, index) => (
                <li key={index} className="space-y-1 border-l-2 border-destructive/50 pl-3">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-medium text-muted-foreground">
                      {mistakeCategoryLabels[error.category] ?? error.category}
                    </span>
                    <span lang="de">
                      <span className="text-destructive line-through">{error.wrong}</span>
                      <span aria-hidden> → </span>
                      <span className="sr-only"> should be </span>
                      <span className="font-medium text-success">{error.right}</span>
                    </span>
                  </p>
                  <p className="text-sm">{error.explanation}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="improved-heading" className="space-y-3">
          <h2 id="improved-heading" className="text-2xl font-semibold">
            A stronger version
          </h2>
          <p className="text-sm text-muted-foreground">
            How a strong {task.level} learner might write the same text. Use it for ideas, not to
            copy.
          </p>
          <p
            lang="de"
            className="whitespace-pre-wrap rounded-2xl border bg-card p-5 shadow-card leading-relaxed"
          >
            {data.improved_text}
          </p>
        </section>

        <section aria-labelledby="next-heading" className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <h2 id="next-heading" className="text-base font-semibold">
              What worked
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {data.strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-semibold">What to work on</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {data.improvements.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        </section>

        <PracticeList items={data.exercises} heading="h2" />

        <details className="rounded-2xl border bg-card p-5 shadow-card text-sm">
          <summary className="cursor-pointer font-medium">Your original text</summary>
          <p lang="de" className="mt-3 whitespace-pre-wrap">
            {data.text}
          </p>
        </details>

        <RubricDetails id={task.rubric.id} version={task.rubric.version} />
      </div>

      <Dialog open={deleting} onOpenChange={setDeleting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this text?</DialogTitle>
            <DialogDescription>
              The text and its feedback are deleted for good. Rewrites of it are kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(data.id, {
                  onSuccess: () => {
                    toast.success("Text deleted");
                    router.push("/writing");
                  },
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Delete text
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
