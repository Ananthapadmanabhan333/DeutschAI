"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  can,
  useCreate,
  useItem,
  useList,
  useMe,
  type Chapter,
  type Course,
  type Lesson,
} from "@/lib/admin-api";

export default function CoursePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const course = useItem<Course>("courses", id);
  const chapters = useList<Chapter>("modules", { parent_id: id });
  if (course.isPending) return <Skeleton className="h-64" />;
  if (course.isError)
    return (
      <ErrorState
        title="This course didn't load"
        error={course.error}
        onRetry={() => void course.refetch()}
      />
    );
  const items = [...(chapters.data?.items ?? [])].sort((a, b) => a.position - b.position);
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/courses" className="underline-offset-4 hover:underline">
            Courses
          </Link>
        }
        title={course.data.title}
        description={course.data.description}
        actions={<StatusBadge status={course.data.status} submittedAt={course.data.submitted_at} />}
      />
      <LifecycleActions
        type="courses"
        item={course.data}
        label={`"${course.data.title}"`}
        onDeleted={() => router.replace("/courses")}
      />
      {course.data.review_note && (
        <p className="mt-2 text-sm text-muted-foreground">Review note: {course.data.review_note}</p>
      )}
      <div className="mt-10 space-y-8">
        {items.map((chapter) => (
          <ChapterSection key={chapter.id} chapter={chapter} canWrite={can(me, "content:write")} />
        ))}
      </div>
      {can(me, "content:write") && (
        <NewChapterForm courseId={id} nextPosition={(items.at(-1)?.position ?? 0) + 1} />
      )}
    </>
  );
}

function ChapterSection({ chapter, canWrite }: { chapter: Chapter; canWrite: boolean }) {
  const lessons = useList<Lesson>("lessons", { parent_id: chapter.id });
  const items = [...(lessons.data?.items ?? [])].sort((a, b) => a.position - b.position);
  return (
    <section aria-labelledby={`chapter-${chapter.id}`} className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id={`chapter-${chapter.id}`} className="text-xl font-semibold">
          {chapter.position}. {chapter.title}
        </h2>
        <StatusBadge status={chapter.status} submittedAt={chapter.submitted_at} />
      </div>
      <LifecycleActions type="modules" item={chapter} label={`chapter "${chapter.title}"`} />
      <ol className="divide-y rounded-2xl border bg-card shadow-card">
        {items.map((lesson) => (
          <li key={lesson.id} className="flex items-center gap-4 px-4 py-3">
            <span className="font-heading text-sm font-semibold text-muted-foreground">
              {chapter.position}.{lesson.position}
            </span>
            <Link
              href={`/lessons/${lesson.id}`}
              className="min-w-0 flex-1 font-medium text-primary underline-offset-4 hover:underline"
            >
              {lesson.title}
            </Link>
            <StatusBadge status={lesson.status} submittedAt={lesson.submitted_at} />
          </li>
        ))}
        {items.length === 0 && (
          <li className="px-4 py-3 text-sm text-muted-foreground">No lessons yet.</li>
        )}
      </ol>
      {canWrite && (
        <NewLessonForm
          moduleId={chapter.id}
          chapter={chapter.position}
          nextPosition={(items.at(-1)?.position ?? 0) + 1}
        />
      )}
    </section>
  );
}

function NewChapterForm({ courseId, nextPosition }: { courseId: string; nextPosition: number }) {
  const create = useCreate("modules");
  const [title, setTitle] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { course_id: courseId, title, position: nextPosition },
      {
        onSuccess: () => {
          toast.success("Chapter added");
          setTitle("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form
      onSubmit={submit}
      className="mt-10 flex flex-wrap items-end gap-3 rounded-lg border border-dashed p-4"
    >
      <div className="min-w-64 flex-1 space-y-2">
        <Label htmlFor="chapter-title">New chapter {nextPosition}</Label>
        <Input
          id="chapter-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>
      <Button type="submit" disabled={create.isPending}>
        Add chapter
      </Button>
    </form>
  );
}

function NewLessonForm({
  moduleId,
  chapter,
  nextPosition,
}: {
  moduleId: string;
  chapter: number;
  nextPosition: number;
}) {
  const router = useRouter();
  const create = useCreate<Record<string, unknown>, Lesson>("lessons");
  const [title, setTitle] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { module_id: moduleId, title, position: nextPosition, estimated_minutes: 15 },
      {
        onSuccess: (lesson) => {
          toast.success("Lesson created");
          router.push(`/lessons/${lesson.id}`);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="min-w-64 flex-1 space-y-2">
        <Label htmlFor={`lesson-title-${moduleId}`} className="sr-only">
          New lesson title in chapter {chapter}
        </Label>
        <Input
          id={`lesson-title-${moduleId}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New lesson title"
          required
        />
      </div>
      <Button type="submit" variant="outline" disabled={create.isPending}>
        Add lesson
      </Button>
    </form>
  );
}
