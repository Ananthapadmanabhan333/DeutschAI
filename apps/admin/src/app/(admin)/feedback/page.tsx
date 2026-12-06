"use client";

import { formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { MessageSquareIcon } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";
import {
  FEEDBACK_KIND_NAMES,
  FEEDBACK_STATUS_NAMES,
  type Feedback,
  type FeedbackStatus,
  useFeedbackCounts,
  useFeedbackQueue,
  useTriageFeedback,
} from "@/lib/beta-api";

const TABS = [
  { value: "new", label: "New" },
  { value: "in_review", label: "In review" },
  { value: "", label: "All" },
];

/** Learners' feedback and bug reports from the apps (docs/LAUNCH.md). */
export default function FeedbackPage() {
  const [status, setStatus] = useState("new");
  const [kind, setKind] = useState("");
  const queue = useFeedbackQueue(status, kind);
  const counts = useFeedbackCounts();
  return (
    <>
      <PageHeader
        title="Feedback"
        description="What learners sent from the apps. Reproduce bugs, log them where the team tracks work, and close each item with a note. P0 and P1 bugs block the launch (docs/QA_TEST_PLAN.md)."
      />
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div role="group" aria-label="Status" className="flex gap-1 rounded-lg border p-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={status === t.value}
              onClick={() => setStatus(t.value)}
              className={cn(
                "min-h-8 rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground",
                status === t.value && "bg-secondary text-secondary-foreground",
              )}
            >
              {t.label}
              {t.value === "new" && counts.data ? ` (${counts.data.new})` : ""}
              {t.value === "in_review" && counts.data ? ` (${counts.data.in_review})` : ""}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          Kind
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="h-9 rounded-md border bg-card px-2"
          >
            <option value="">All</option>
            {Object.entries(FEEDBACK_KIND_NAMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {queue.isPending ? (
        <Skeleton className="h-48" />
      ) : queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
      ) : queue.data.items.length === 0 ? (
        <EmptyState
          icon={MessageSquareIcon}
          title="Nothing here"
          description="No feedback with this status."
        />
      ) : (
        <ul className="space-y-3" aria-label="Feedback">
          {queue.data.items.map((item) => (
            <FeedbackItem key={item.id} item={item} />
          ))}
        </ul>
      )}
    </>
  );
}

function FeedbackItem({ item }: { item: Feedback }) {
  const id = useId();
  const triage = useTriageFeedback();
  const [status, setStatus] = useState<FeedbackStatus>(item.status);
  const [note, setNote] = useState(item.staff_note ?? "");
  const changed = status !== item.status || note !== (item.staff_note ?? "");
  return (
    <li className="rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-medium">{FEEDBACK_KIND_NAMES[item.kind]}</span>
        <span className="text-sm text-muted-foreground">
          {item.app}
          {item.app_version ? ` ${item.app_version}` : ""}
          {item.page ? `, ${item.page}` : ""}
        </span>
        <span className="ml-auto text-xs text-muted-foreground">
          {formatRelative(item.created_at)}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap">{item.message}</p>
      <p className="mt-1 text-xs">
        <Link href={`/users/${item.user_id}`} className="text-muted-foreground underline">
          Open the learner
        </Link>
      </p>
      <form
        className="mt-3 grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          triage.mutate(
            { id: item.id, status, staff_note: note.trim() || null },
            {
              onSuccess: () => toast.success("Saved"),
              onError: (error) => toast.error(errorMessage(error)),
            },
          );
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-status`}>Status</Label>
          <select
            id={`${id}-status`}
            value={status}
            onChange={(e) => setStatus(e.target.value as FeedbackStatus)}
            className="h-9 w-full rounded-md border bg-card px-2 text-sm"
          >
            {Object.entries(FEEDBACK_STATUS_NAMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-note`}>Team note</Label>
          <Textarea
            id={`${id}-note`}
            rows={1}
            maxLength={4000}
            value={note}
            placeholder="What was done, or the ticket it's tracked in"
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" disabled={!changed || triage.isPending}>
          {triage.isPending && <Spinner label="Saving" />}
          Save
        </Button>
      </form>
    </li>
  );
}
