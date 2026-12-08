"use client";

import { ApiError } from "@deutschai/api-client";
import { countWords } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftIcon, ClockIcon, Maximize2Icon, Minimize2Icon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { tutorErrorMessage } from "@/components/tutor/answer-view";
import { EXAM_LABELS, FREE_TYPES } from "@/components/writing/labels";
import { RubricDetails } from "@/components/writing/rubric-details";
import {
  submitWriting,
  useWritingSubmission,
  useWritingTasks,
  writingKeys,
  type FreeTextType,
  type WritingTask,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const MAX_CHARS = 6000;

export default function WriteTaskPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const parentId = useSearchParams().get("parent");
  const tasks = useWritingTasks();
  if (tasks.isPending) return <PageSkeleton />;
  if (tasks.isError) return <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />;
  const task = tasks.data.find((t) => t.id === taskId) ?? null;
  if (taskId !== "free" && !task)
    return (
      <ErrorState
        title="There is no such writing task"
        error={new Error("It may have been retired. Choose another task.")}
      />
    );
  return parentId ? (
    <Rewrite parentId={parentId} task={task} />
  ) : (
    <Editor task={task} parentId={null} initialText="" />
  );
}

function Rewrite({ parentId, task }: { parentId: string; task: WritingTask | null }) {
  const parent = useWritingSubmission(parentId);
  if (parent.isPending) return <PageSkeleton />;
  if (parent.isError) return <ErrorState error={parent.error} />;
  return <Editor task={task} parentId={parentId} initialText={parent.data.text} />;
}

function Editor({
  task,
  parentId,
  initialText,
}: {
  task: WritingTask | null;
  parentId: string | null;
  initialText: string;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState(initialText);
  const [freeType, setFreeType] = useState<FreeTextType>("informal_email");
  const [focusMode, setFocusMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldId = useId();
  const countId = useId();
  const words = countWords(text);
  const min = task?.min_words ?? 20;
  const max = task?.max_words ?? 300;
  const within = words >= min && words <= max;

  useEffect(() => {
    if (!busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const result = await submitWriting({
        task_id: task?.id ?? "free",
        text,
        text_type: task ? undefined : freeType,
        parent_id: parentId ?? undefined,
      });
      queryClient.setQueryData(writingKeys.submission(result.id), result);
      void queryClient.invalidateQueries({ queryKey: writingKeys.history });
      router.push(`/writing/submissions/${result.id}`);
    } catch (e) {
      setError(writingErrorMessage(e));
      setBusy(false);
    }
  }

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
        title={task ? task.title.replace(/^.*?: /, "") : "Your own text"}
        description={
          task
            ? `${EXAM_LABELS[task.exam]} task, level ${task.level}. ${task.instructions}`
            : "Write about anything you like. It is scored on the everyday rubric at your level."
        }
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={focusMode}
            onClick={() => setFocusMode((f) => !f)}
            className="rounded-full"
          >
            {focusMode ? (
              <>
                <Minimize2Icon className="size-4" aria-hidden />
                Show task brief
              </>
            ) : (
              <>
                <Maximize2Icon className="size-4" aria-hidden />
                Focus mode
              </>
            )}
          </Button>
        }
      />
      <div
        className={cn(
          "grid gap-8",
          focusMode ? "mx-auto max-w-3xl" : "max-w-5xl lg:grid-cols-[minmax(0,1fr)_20rem]",
        )}
      >
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {parentId && (
            <p className="text-sm text-muted-foreground">
              Rewriting your earlier text: change what the feedback pointed out, then submit to
              compare the scores.
            </p>
          )}
          {!task && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">What are you writing?</legend>
              <div className="flex flex-wrap gap-2">
                {FREE_TYPES.map((t) => (
                  <label
                    key={t.value}
                    className={cn(
                      "cursor-pointer rounded-full border bg-card px-4 py-1.5 text-sm shadow-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                      freeType === t.value &&
                        "border-primary bg-secondary text-secondary-foreground",
                    )}
                  >
                    <input
                      type="radio"
                      name="text-type"
                      value={t.value}
                      checked={freeType === t.value}
                      onChange={() => setFreeType(t.value)}
                      className="sr-only"
                    />
                    {t.label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Label htmlFor={fieldId}>Your text</Label>
          <Textarea
            id={fieldId}
            lang="de"
            rows={14}
            maxLength={MAX_CHARS}
            value={text}
            disabled={busy}
            spellCheck={false}
            aria-describedby={countId}
            className="min-h-80 resize-y rounded-2xl bg-card p-5 text-base leading-relaxed shadow-card"
            onChange={(event) => setText(event.target.value)}
          />
          <p
            id={countId}
            className={cn(
              "text-sm",
              words === 0 ? "text-muted-foreground" : within ? "text-success" : "text-warning",
            )}
          >
            {words} {words === 1 ? "word" : "words"}, aim for {min} to {max}
            {words > 0 && !within && (words < min ? ": a bit short" : ": a bit long")}
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              size="lg"
              className="rounded-full px-6"
              disabled={busy || words < 5}
            >
              {busy && <Spinner className="size-4" />}
              {busy ? "Scoring your text…" : "Submit for feedback"}
            </Button>
            {busy && (
              <span role="status" className="text-sm text-muted-foreground">
                This takes up to a minute.
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Your text is sent to an AI provider for scoring, without your name or contact details,
            and kept in your history until you delete it.
          </p>
        </form>

        {!focusMode && (
          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start" aria-label="The task">
          {task && (
            <section className="space-y-3 rounded-2xl border bg-secondary/50 p-5">
              <h2 className="font-sans text-base font-semibold">
                <span lang="de">Aufgabe</span>{" "}
                <span className="font-normal text-muted-foreground">(task)</span>
              </h2>
              <p lang="de">{task.prompt_de}</p>
              {task.content_points.length > 0 && (
                <>
                  <h3 className="text-sm font-semibold">Cover these points</h3>
                  <ul lang="de" className="list-disc space-y-1 pl-5 text-sm">
                    {task.content_points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                </>
              )}
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <ClockIcon className="size-4" aria-hidden />
                About {task.minutes} minutes
              </p>
            </section>
          )}
          <RubricDetails id={task?.rubric.id ?? "general"} version={task?.rubric.version ?? 1} />
          </aside>
        )}
      </div>
    </>
  );
}

function writingErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code.startsWith("writing_")) return error.message;
    if (["ai_not_configured", "ai_unavailable", "ai_paused"].includes(error.code))
      return "Writing feedback isn't available right now. Your text is still here; try again later.";
  }
  return tutorErrorMessage(error);
}
