"use client";

import { formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { type Report, type ReportStatus, useReply, useReport, useTriage } from "@/lib/ops-api";

import { CATEGORY_NAMES, FEATURE_NAMES, STATUS_NAMES } from "../labels";

function show(value: unknown): string {
  if (value === null || value === undefined) return "–";
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

/** One report: what the learner saw and why they reported it, then triage and a reply. */
export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const report = useReport(id);
  if (report.isPending) return <Skeleton className="h-96" />;
  if (report.isError)
    return <ErrorState error={report.error} onRetry={() => void report.refetch()} />;
  const r = report.data;
  const c = r.context as Record<string, unknown>;
  return (
    <>
      <Link
        href="/reports"
        className="mb-4 inline-flex min-h-6 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> AI reports
      </Link>
      <PageHeader
        title={`${FEATURE_NAMES[r.feature]}: ${CATEGORY_NAMES[r.category]}`}
        description={`Reported ${formatRelative(r.created_at)}. ${STATUS_NAMES[r.status]}.`}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="context-title" className="space-y-4">
          <h2 id="context-title" className="text-lg font-semibold">
            What the learner saw
          </h2>
          {r.comment && (
            <blockquote className="rounded-lg border-l-4 border-primary bg-card p-4">
              <p className="text-sm text-muted-foreground">The learner wrote:</p>
              <p>{r.comment}</p>
            </blockquote>
          )}
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Model</dt>
            <dd className="font-mono">
              {show(c.provider ? `${c.provider} / ${c.model}` : c.model)}
            </dd>
            <dt className="text-muted-foreground">Prompt</dt>
            <dd className="font-mono">{show(c.prompt_version)}</dd>
            {"stt_model" in c && (
              <>
                <dt className="text-muted-foreground">Speech recognition</dt>
                <dd className="font-mono">{show(c.stt_model)}</dd>
              </>
            )}
            {"rubric" in c && (
              <>
                <dt className="text-muted-foreground">Rubric</dt>
                <dd className="font-mono">{show(c.rubric)}</dd>
              </>
            )}
          </dl>
          <Block title="Input" lang="de" text={show(c.input)} />
          {"transcript" in c && (
            <Block title="What was heard" lang="de" text={show(c.transcript)} />
          )}
          <Block title="AI output" text={show(c.output)} />
          {c.payload ? <Block title="Structured answer" text={show(c.payload)} /> : null}
        </section>
        <div className="space-y-6">
          <TriageForm report={r} />
          <ReplyForm report={r} />
        </div>
      </div>
    </>
  );
}

function Block({ title, text, lang }: { title: string; text: string; lang?: string }) {
  return (
    <div className="space-y-1">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <pre
        lang={lang}
        className="max-h-96 overflow-auto rounded-lg border bg-muted/40 p-3 text-sm whitespace-pre-wrap"
      >
        {text}
      </pre>
    </div>
  );
}

function TriageForm({ report }: { report: Report }) {
  const triage = useTriage(report.id);
  const [status, setStatus] = useState<ReportStatus>(report.status);
  const [note, setNote] = useState(report.resolution_note ?? "");
  const [link, setLink] = useState(report.fix_link ?? "");
  return (
    <form
      aria-labelledby="triage-title"
      className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        triage.mutate(
          { status, resolution_note: note || null, fix_link: link || null },
          {
            onSuccess: () => toast.success("Report updated"),
            onError: (err) => toast.error(errorMessage(err)),
          },
        );
      }}
    >
      <h2 id="triage-title" className="text-lg font-semibold">
        Triage
      </h2>
      <div className="space-y-1.5">
        <Label htmlFor="report-status">Status</Label>
        <select
          id="report-status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ReportStatus)}
          className="h-10 w-full rounded-md border bg-card px-3"
        >
          {Object.entries(STATUS_NAMES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="report-note">What was done (needed to close it)</Label>
        <Textarea
          id="report-note"
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="For example: added to the correction evaluation set; prompt change in ticket 12."
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="report-link">Link to the fix (optional)</Label>
        <Input id="report-link" type="url" value={link} onChange={(e) => setLink(e.target.value)} />
      </div>
      <Button type="submit" disabled={triage.isPending}>
        {triage.isPending && <Spinner label="Saving" />}
        Save
      </Button>
    </form>
  );
}

function ReplyForm({ report }: { report: Report }) {
  const reply = useReply(report.id);
  const [text, setText] = useState("");
  if (report.reply)
    return (
      <section
        aria-labelledby="reply-title"
        className="space-y-2 rounded-2xl border bg-card p-6 shadow-card"
      >
        <h2 id="reply-title" className="text-lg font-semibold">
          Reply sent
        </h2>
        <p className="text-sm">{report.reply}</p>
        {report.replied_at && (
          <p className="text-xs text-muted-foreground">{formatRelative(report.replied_at)}</p>
        )}
      </section>
    );
  return (
    <form
      aria-labelledby="reply-title"
      className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
      onSubmit={(e) => {
        e.preventDefault();
        reply.mutate(text.trim(), {
          onSuccess: () => {
            toast.success("Reply sent to the learner");
            setText("");
          },
          onError: (err) => toast.error(errorMessage(err)),
        });
      }}
    >
      <h2 id="reply-title" className="text-lg font-semibold">
        Reply to the learner
      </h2>
      <p className="text-sm text-muted-foreground">
        One reply per report. It arrives as a notification in the app.
      </p>
      <Label htmlFor="report-reply" className="sr-only">
        Reply
      </Label>
      <Textarea
        id="report-reply"
        rows={4}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Thanks for telling us. You were right: …"
      />
      <Button type="submit" disabled={reply.isPending || text.trim().length < 5}>
        {reply.isPending && <Spinner label="Sending" />}
        Send reply
      </Button>
    </form>
  );
}
