"use client";

import { Button } from "@deutschai/ui/button";
import { errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  can,
  useCreate,
  useList,
  useMe,
  useRemove,
  type Exercise,
  type Question,
} from "@/lib/admin-api";

import { LifecycleActions } from "./lifecycle-actions";
import { describeAnswer, QuestionForm } from "./question-form";
import { StatusBadge } from "./status-badge";

/** An exercise with its questions. Questions can change only while the exercise is a draft. */
export function ExerciseEditor({ exercise }: { exercise: Exercise }) {
  const { data: me } = useMe();
  const questions = useList<Question>("questions", { parent_id: exercise.id });
  const removeQuestion = useRemove("questions");
  const items = [...(questions.data?.items ?? [])].sort((a, b) => a.position - b.position);
  const editable = exercise.status === "draft" && can(me, "content:write");
  return (
    <section
      aria-labelledby={`exercise-${exercise.id}`}
      className="space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={`exercise-${exercise.id}`} className="text-lg font-semibold">
            {exercise.title}
          </h3>
          <p className="text-sm text-muted-foreground">
            {exercise.instructions.en} Pass mark {exercise.pass_mark_percent}%.
          </p>
        </div>
        <StatusBadge status={exercise.status} submittedAt={exercise.submitted_at} />
      </div>
      <LifecycleActions type="exercises" item={exercise} label={`"${exercise.title}"`} />
      {exercise.review_note && (
        <p className="text-sm text-muted-foreground">Review note: {exercise.review_note}</p>
      )}

      {questions.isPending ? (
        <Spinner label="Loading questions" />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No questions yet. An exercise needs at least one before review.
        </p>
      ) : (
        <ol className="divide-y rounded-md border">
          {items.map((q) => (
            <li key={q.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <span className="font-heading text-sm font-semibold text-muted-foreground">
                {q.position}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p lang="de" className="font-medium">
                  {q.prompt}
                </p>
                <p className="text-sm text-muted-foreground">
                  {q.type.replaceAll("_", " ")}: <span lang="de">{describeAnswer(q.spec)}</span>
                  {q.error_category && ` · ${q.error_category.replaceAll("_", " ")}`}
                  {q.audio && " · plays a recording"}
                </p>
                {q.explanation.en && (
                  <p className="text-sm text-muted-foreground">Explanation: {q.explanation.en}</p>
                )}
              </div>
              {editable && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() =>
                    removeQuestion.mutate(q.id, {
                      onSuccess: () => toast.success("Question deleted"),
                      onError: (e) => toast.error(errorMessage(e)),
                    })
                  }
                >
                  Delete
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      {editable && (
        <QuestionForm exerciseId={exercise.id} nextPosition={(items.at(-1)?.position ?? 0) + 1} />
      )}
    </section>
  );
}

/** Creates an exercise inside a lesson, or a practice drill for a grammar topic. */
export function NewExerciseForm({
  lessonId,
  grammarTopicId,
  level,
  nextPosition,
}: {
  lessonId?: string;
  grammarTopicId?: string;
  level: string;
  nextPosition?: number;
}) {
  const create = useCreate("exercises");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("Choose or write the right answer.");
  const [passMark, setPassMark] = useState("70");

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      {
        lesson_id: lessonId ?? null,
        position: lessonId ? nextPosition : null,
        grammar_topic_id: grammarTopicId ?? null,
        title,
        kind: lessonId ? "quiz" : "drill",
        skill: "grammar",
        cefr_level: level,
        instructions: { en: instructions },
        pass_mark_percent: Number(passMark),
      },
      {
        onSuccess: () => {
          toast.success("Exercise created");
          setTitle("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      className="grid gap-4 rounded-lg border border-dashed p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_auto] sm:items-end"
    >
      <div className="space-y-2">
        <Label htmlFor="new-exercise-title">New exercise title</Label>
        <Input
          id="new-exercise-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-exercise-instructions">Instructions</Label>
        <Input
          id="new-exercise-instructions"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-exercise-pass">Pass mark %</Label>
        <Input
          id="new-exercise-pass"
          type="number"
          min={0}
          max={100}
          value={passMark}
          onChange={(e) => setPassMark(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={create.isPending}>
        Create exercise
      </Button>
    </form>
  );
}
