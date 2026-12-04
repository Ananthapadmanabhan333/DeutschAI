"use client";

import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { formatRelative } from "@deutschai/domain";
import { ClipboardCheckIcon } from "lucide-react";
import Link from "next/link";

import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { can, useList, useMe, type ContentType } from "@/lib/admin-api";

interface Reviewable {
  id: string;
  status: string;
  submitted_at: string | null;
  title?: string;
  lemma?: string;
  article?: string | null;
  course_id?: string;
  lesson_id?: string | null;
  grammar_topic_id?: string | null;
}

const SECTIONS: { type: ContentType; label: string }[] = [
  { type: "courses", label: "Courses" },
  { type: "modules", label: "Chapters" },
  { type: "lessons", label: "Lessons" },
  { type: "exercises", label: "Exercises" },
  { type: "grammar-topics", label: "Grammar topics" },
  { type: "vocabulary", label: "Words" },
  { type: "audio", label: "Recordings" },
  { type: "exam-papers", label: "Exam papers" },
];

function href(type: ContentType, item: Reviewable): string {
  switch (type) {
    case "courses":
      return `/courses/${item.id}`;
    case "modules":
      return `/courses/${item.course_id}`;
    case "lessons":
      return `/lessons/${item.id}`;
    case "exercises":
      return item.lesson_id ? `/lessons/${item.lesson_id}` : `/grammar/${item.grammar_topic_id}`;
    case "grammar-topics":
      return `/grammar/${item.id}`;
    case "audio":
      return `/audio/${item.id}`;
    case "exam-papers":
      return `/exams/${item.id}`;
    default:
      return `/vocabulary?q=${encodeURIComponent(item.lemma ?? "")}`;
  }
}

export default function ReviewQueuePage() {
  const { data: me } = useMe();
  if (me && !can(me, "content:read_all")) {
    return (
      <>
        <PageHeader title="DeutschAI Admin" description="Your sections are in the menu." />
        <ul className="space-y-2">
          {can(me, "exams:checkpoints") && (
            <li>
              <Link href="/mock-orals" className="text-primary underline-offset-4 hover:underline">
                Mock orals
              </Link>
            </li>
          )}
          {can(me, "exams:results") && (
            <li>
              <Link
                href="/exam-results"
                className="text-primary underline-offset-4 hover:underline"
              >
                Exam results
              </Link>
            </li>
          )}
        </ul>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title="Review queue"
        description="Drafts that editors have submitted. A reviewer checks the German and the answers, then publishes with a note."
      />
      <div className="space-y-10">
        {SECTIONS.map((section) => (
          <QueueSection key={section.type} {...section} />
        ))}
      </div>
    </>
  );
}

function QueueSection({ type, label }: { type: ContentType; label: string }) {
  const list = useList<Reviewable>(type, { awaiting_review: true });
  const items = list.data?.items ?? [];
  return (
    <section aria-labelledby={`queue-${type}`}>
      <h2 id={`queue-${type}`} className="mb-3 text-lg font-semibold">
        {label}{" "}
        {list.data && (
          <span className="text-muted-foreground">
            ({items.length}
            {list.data.next_cursor ? "+" : ""})
          </span>
        )}
      </h2>
      {list.isPending ? (
        <Skeleton className="h-16" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheckIcon}
          title="Nothing waiting"
          description={`No ${label.toLowerCase()} are waiting for review.`}
        />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link
                  href={href(type, item)}
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  lang={item.lemma ? "de" : undefined}
                >
                  {item.lemma
                    ? `${item.article ? `${item.article} ` : ""}${item.lemma}`
                    : item.title}
                </Link>
                {item.submitted_at && (
                  <p className="text-sm text-muted-foreground">
                    Submitted {formatRelative(item.submitted_at)}
                  </p>
                )}
              </div>
              <LifecycleActions
                type={type}
                item={item}
                label={item.title ?? item.lemma ?? "this item"}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
