"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Skeleton } from "@deutschai/ui/skeleton";
import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { can, useCreate, useList, useMe, type Course } from "@/lib/admin-api";

export default function CoursesPage() {
  const { data: me } = useMe();
  const courses = useList<Course>("courses");
  const items = [...(courses.data?.items ?? [])].sort((a, b) =>
    a.cefr_level.localeCompare(b.cefr_level),
  );
  return (
    <>
      <PageHeader
        title="Courses"
        description="Every course, in every status. Open one to edit its chapters and lessons."
      />
      {courses.isPending ? (
        <Skeleton className="h-40" />
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={BookOpenIcon}
          title="No courses yet"
          description="Create the first course below, or import the curriculum files."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-4 px-4 py-3">
              <span className="font-heading text-sm font-semibold text-muted-foreground">
                {c.cefr_level}
              </span>
              <Link
                href={`/courses/${c.id}`}
                className="min-w-0 flex-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {c.title}
              </Link>
              <StatusBadge status={c.status} submittedAt={c.submitted_at} />
            </li>
          ))}
        </ul>
      )}
      {can(me, "content:write") && <NewCourseForm />}
    </>
  );
}

function NewCourseForm() {
  const create = useCreate<Record<string, unknown>, Course>("courses");
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [level, setLevel] = useState("A1");
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { title, slug, cefr_level: level },
      {
        onSuccess: () => {
          toast.success("Course created");
          setTitle("");
          setSlug("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form
      onSubmit={submit}
      className="mt-8 grid gap-4 rounded-lg border border-dashed p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem_auto] sm:items-end"
    >
      <div className="space-y-2">
        <Label htmlFor="course-title">New course title</Label>
        <Input
          id="course-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="course-slug">Address (lowercase-with-dashes)</Label>
        <Input
          id="course-slug"
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="course-level">Level</Label>
        <Select value={level} onValueChange={setLevel}>
          <SelectTrigger id="course-level" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {cefrLevels.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={create.isPending}>
        Create course
      </Button>
    </form>
  );
}
