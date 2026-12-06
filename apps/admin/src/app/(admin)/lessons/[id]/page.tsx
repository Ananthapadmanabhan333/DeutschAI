"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Textarea } from "@deutschai/ui/textarea";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BlockForm } from "@/components/block-form";
import { ExerciseEditor, NewExerciseForm } from "@/components/exercise-editor";
import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  can,
  useItem,
  useList,
  useMe,
  useRemove,
  useUpdate,
  type Block,
  type Chapter,
  type Course,
  type Exercise,
  type GrammarTopic,
  type Lesson,
} from "@/lib/admin-api";

export default function LessonEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const lesson = useItem<Lesson>("lessons", id);
  const chapter = useItem<Chapter>("modules", lesson.data?.module_id);
  const course = useItem<Course>("courses", chapter.data?.course_id);
  const blocks = useList<Block>("lesson-contents", { parent_id: id });
  const exercises = useList<Exercise>("exercises", { parent_id: id });
  const topics = useList<GrammarTopic>("grammar-topics");

  if (lesson.isPending) return <Skeleton className="h-96" />;
  if (lesson.isError)
    return (
      <ErrorState
        title="This lesson didn't load"
        error={lesson.error}
        onRetry={() => void lesson.refetch()}
      />
    );
  const blockItems = [...(blocks.data?.items ?? [])].sort((a, b) => a.position - b.position);
  const exerciseItems = [...(exercises.data?.items ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );
  const canWrite = can(me, "content:write");
  // Published and archived lessons were approved as they are (the API refuses edits too).
  const editable = lesson.data.status === "draft";

  return (
    <>
      <PageHeader
        eyebrow={
          course.data && chapter.data ? (
            <Link
              href={`/courses/${course.data.id}`}
              className="underline-offset-4 hover:underline"
            >
              {course.data.title} · Chapter {chapter.data.position}: {chapter.data.title}
            </Link>
          ) : (
            "Lesson"
          )
        }
        title={lesson.data.title}
        actions={<StatusBadge status={lesson.data.status} submittedAt={lesson.data.submitted_at} />}
      />
      <LifecycleActions
        type="lessons"
        item={lesson.data}
        label={`"${lesson.data.title}"`}
        onDeleted={() =>
          router.replace(chapter.data ? `/courses/${chapter.data.course_id}` : "/courses")
        }
      />
      {lesson.data.review_note && (
        <p className="mt-2 text-sm text-muted-foreground">Review note: {lesson.data.review_note}</p>
      )}

      {canWrite && editable && <LessonDetailsForm lesson={lesson.data} />}
      {canWrite && !editable && (
        <p className="mt-6 rounded-2xl border bg-card px-5 py-4 shadow-card text-sm text-muted-foreground">
          {lesson.data.status === "published"
            ? "This lesson is published, so its details and blocks can't change: a reviewer approved it as it is. To correct it, archive it and add a corrected lesson for review."
            : "This lesson is archived and can't change. Add a new lesson to the chapter to replace it."}
        </p>
      )}

      <section aria-labelledby="blocks-title" className="mt-10 space-y-4">
        <h2 id="blocks-title" className="text-xl font-semibold">
          Lesson content
        </h2>
        <p className="text-sm text-muted-foreground">
          Learners see these blocks in order. The exercise block is where the quiz appears.
        </p>
        <BlockList
          blocks={blockItems}
          topics={topics.data?.items ?? []}
          exercises={exerciseItems}
          canWrite={canWrite && editable}
        />
        {canWrite && editable && (
          <BlockForm
            lessonId={id}
            nextPosition={(blockItems.at(-1)?.position ?? 0) + 1}
            exercises={exerciseItems}
            topics={topics.data?.items ?? []}
          />
        )}
      </section>

      <section aria-labelledby="exercises-title" className="mt-10 space-y-4">
        <h2 id="exercises-title" className="text-xl font-semibold">
          Exercises
        </h2>
        <p className="text-sm text-muted-foreground">
          Learners complete the lesson by passing every published exercise in it.
        </p>
        {exerciseItems.map((exercise) => (
          <ExerciseEditor key={exercise.id} exercise={exercise} />
        ))}
        {canWrite && course.data && (
          <NewExerciseForm
            lessonId={id}
            level={course.data.cefr_level}
            nextPosition={(exerciseItems.at(-1)?.position ?? 0) + 1}
          />
        )}
      </section>
    </>
  );
}

function LessonDetailsForm({ lesson }: { lesson: Lesson }) {
  const update = useUpdate("lessons", lesson.id);
  const [title, setTitle] = useState(lesson.title);
  const [objective, setObjective] = useState(lesson.objective ?? "");
  const [minutes, setMinutes] = useState(String(lesson.estimated_minutes));
  function submit(event: FormEvent) {
    event.preventDefault();
    update.mutate(
      { title, objective: objective || null, estimated_minutes: Number(minutes) },
      {
        onSuccess: () => toast.success("Lesson saved"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form
      onSubmit={submit}
      className="mt-6 grid gap-4 rounded-2xl border bg-card p-5 shadow-card sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_7rem_auto] sm:items-end"
    >
      <div className="space-y-2">
        <Label htmlFor="lesson-title">Title</Label>
        <Input
          id="lesson-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lesson-objective">Objective (&ldquo;I can …&rdquo;)</Label>
        <Textarea
          id="lesson-objective"
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          rows={1}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lesson-minutes">Minutes</Label>
        <Input
          id="lesson-minutes"
          type="number"
          min={1}
          max={120}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      </div>
      <Button type="submit" variant="outline" disabled={update.isPending}>
        Save details
      </Button>
    </form>
  );
}

function BlockList({
  blocks,
  topics,
  exercises,
  canWrite,
}: {
  blocks: Block[];
  topics: GrammarTopic[];
  exercises: Exercise[];
  canWrite: boolean;
}) {
  const remove = useRemove("lesson-contents");
  if (blocks.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        No blocks yet. A lesson needs at least one before review.
      </p>
    );
  return (
    <ol className="space-y-2">
      {blocks.map((block) => (
        <li key={block.id} className="flex gap-4 rounded-2xl border bg-card px-5 py-4 shadow-card">
          <span className="font-heading text-sm font-semibold text-muted-foreground">
            {block.position}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium text-muted-foreground">
              {block.kind.replaceAll("_", " ")}
            </p>
            <BlockPreview block={block} topics={topics} exercises={exercises} />
          </div>
          {canWrite && (
            <Button
              size="sm"
              variant="ghost"
              className="self-start text-destructive"
              onClick={() =>
                remove.mutate(block.id, {
                  onSuccess: () => toast.success("Block removed"),
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Remove
            </Button>
          )}
        </li>
      ))}
    </ol>
  );
}

function BlockPreview({
  block,
  topics,
  exercises,
}: {
  block: Block;
  topics: GrammarTopic[];
  exercises: Exercise[];
}) {
  const body = block.body as Record<string, unknown>;
  switch (block.kind) {
    case "text":
      return (
        <p className="line-clamp-3 whitespace-pre-line text-sm">
          {(body.text as Record<string, string>).en}
        </p>
      );
    case "example":
      return (
        <p className="text-sm">
          <span lang="de" className="font-medium">
            {String(body.german)}
          </span>{" "}
          <span className="text-muted-foreground">
            {(body.translations as Record<string, string>).en}
          </span>
        </p>
      );
    case "vocabulary_list":
      return <p className="text-sm">{(body.vocabulary_item_ids as string[]).length} words</p>;
    case "grammar_note":
      return (
        <p className="text-sm">
          {topics.find((t) => t.id === body.grammar_topic_id)?.title ?? "Grammar topic"}
        </p>
      );
    case "exercise":
      return (
        <p className="text-sm">
          {exercises.find((e) => e.id === body.exercise_id)?.title ?? "Exercise"}
        </p>
      );
    case "audio":
      return (
        <p className="text-sm">
          <Link
            href={`/audio/${String(body.audio_asset_id)}`}
            className="text-primary underline-offset-4 hover:underline"
          >
            Open the recording
          </Link>
          {body.transcript === "always" ? " · transcript shown from the start" : ""}
        </p>
      );
    default:
      return null;
  }
}
