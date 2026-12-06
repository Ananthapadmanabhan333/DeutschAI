"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { formatRelative } from "@deutschai/domain";
import { VideoIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import {
  useCancelCheckpoint,
  useCheckpoints,
  useExamBlueprints,
  useReportCheckpoint,
  useScheduleCheckpoint,
  type Checkpoint,
  type ExamBlueprint,
} from "@/lib/admin-api";

const TABS = [
  { status: "requested", label: "Requested" },
  { status: "scheduled", label: "Scheduled" },
  { status: "completed", label: "Done" },
  { status: "cancelled", label: "Cancelled" },
] as const;

export default function MockOralsPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["status"]>("requested");
  const list = useCheckpoints(tab);
  const blueprints = useExamBlueprints();
  return (
    <>
      <PageHeader
        title="Mock orals"
        description="Learners ask for a mock speaking exam with a human examiner. Propose a time and a video-call link, run it, then enter a score for each speaking part and a written report. The learner sees it in their Exams page."
      />
      <div role="tablist" aria-label="Status" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Button
            key={t.status}
            role="tab"
            aria-selected={tab === t.status}
            variant={tab === t.status ? "default" : "outline"}
            size="sm"
            onClick={() => setTab(t.status)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      {list.isPending ? (
        <Skeleton className="h-40" />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={VideoIcon} title="None here" description="Nothing with this status." />
      ) : (
        <ul className="space-y-4">
          {list.data.map((c) => (
            <CheckpointItem
              key={c.id}
              checkpoint={c}
              blueprint={blueprints.data?.find((b) => b.id === c.blueprint_id)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

function CheckpointItem({
  checkpoint: c,
  blueprint,
}: {
  checkpoint: Checkpoint;
  blueprint: ExamBlueprint | undefined;
}) {
  const cancel = useCancelCheckpoint(c.id);
  return (
    <li className="space-y-3 rounded-2xl border bg-card p-5 shadow-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {c.learner_name ?? "A learner"} · {c.short_name}
        </p>
        <p className="text-sm text-muted-foreground">Requested {formatRelative(c.created_at)}</p>
      </div>
      <p className="text-sm">
        <span className="text-muted-foreground">Times ({c.time_zone}):</span> {c.availability}
      </p>
      {c.scheduled_at && (
        <p className="text-sm">
          Scheduled for{" "}
          {new Date(c.scheduled_at).toLocaleString(undefined, {
            dateStyle: "full",
            timeStyle: "short",
          })}{" "}
          (your time) · {c.meeting_url}
        </p>
      )}
      {(c.status === "requested" || c.status === "scheduled") && <ScheduleForm checkpoint={c} />}
      {c.status === "scheduled" && blueprint && <ReportForm checkpoint={c} blueprint={blueprint} />}
      {c.status === "completed" && (
        <div className="space-y-1 text-sm">
          <p>
            {c.scores.map((s) => `${s.title}: ${s.points}/${s.max}`).join(" · ")} ({c.total_percent}
            %)
          </p>
          <p className="whitespace-pre-line text-muted-foreground">{c.report}</p>
        </div>
      )}
      {(c.status === "requested" || c.status === "scheduled") && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate({}, { onError: (e) => toast.error(errorMessage(e)) })}
        >
          Cancel this request
        </Button>
      )}
    </li>
  );
}

function ScheduleForm({ checkpoint: c }: { checkpoint: Checkpoint }) {
  const schedule = useScheduleCheckpoint(c.id);
  const [when, setWhen] = useState("");
  const [url, setUrl] = useState(c.meeting_url ?? "");
  function submit(event: FormEvent) {
    event.preventDefault();
    schedule.mutate(
      { scheduled_at: new Date(when).toISOString(), meeting_url: url },
      {
        onSuccess: () => toast.success("Scheduled. The learner sees the time and link."),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <div className="space-y-1">
        <Label htmlFor={`when-${c.id}`}>{c.scheduled_at ? "New time" : "Time"} (your time)</Label>
        <Input
          id={`when-${c.id}`}
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          required
        />
      </div>
      <div className="min-w-64 flex-1 space-y-1">
        <Label htmlFor={`url-${c.id}`}>Video-call link</Label>
        <Input
          id={`url-${c.id}`}
          type="url"
          pattern="https://.*"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://"
          required
        />
      </div>
      <Button type="submit" size="sm" disabled={schedule.isPending}>
        {schedule.isPending && <Spinner label="Saving" />}
        {c.scheduled_at ? "Reschedule" : "Schedule"}
      </Button>
    </form>
  );
}

function ReportForm({
  checkpoint: c,
  blueprint,
}: {
  checkpoint: Checkpoint;
  blueprint: ExamBlueprint;
}) {
  const report = useReportCheckpoint(c.id);
  const speaking = blueprint.modules.find((m) => m.skill === "speaking");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [text, setText] = useState("");
  if (!speaking) return null;
  function submit(event: FormEvent) {
    event.preventDefault();
    report.mutate(
      {
        scores: Object.fromEntries(
          Object.entries(scores).map(([k, v]) => [k, Number(v.replace(",", "."))]),
        ),
        report: text,
      },
      {
        onSuccess: () => toast.success("Report saved. The learner can read it now."),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border p-3">
      <p className="text-sm font-medium">After the mock oral: the examiner&apos;s report</p>
      <div className="flex flex-wrap gap-3">
        {speaking.parts.map((p) => (
          <div key={p.key} className="space-y-1">
            <Label htmlFor={`score-${c.id}-${p.key}`}>
              {p.title} (0–{p.max_points})
            </Label>
            <Input
              id={`score-${c.id}-${p.key}`}
              inputMode="decimal"
              className="w-24"
              value={scores[p.key] ?? ""}
              onChange={(e) => setScores((s) => ({ ...s, [p.key]: e.target.value }))}
              required
            />
          </div>
        ))}
      </div>
      <div className="space-y-1">
        <Label htmlFor={`report-${c.id}`}>Report for the learner</Label>
        <Textarea
          id={`report-${c.id}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          minLength={20}
          required
          placeholder="What went well, what to practise, and how ready they seem for this part of the exam."
        />
      </div>
      <Button type="submit" size="sm" disabled={report.isPending}>
        {report.isPending && <Spinner label="Saving" />}
        Save the report
      </Button>
    </form>
  );
}
