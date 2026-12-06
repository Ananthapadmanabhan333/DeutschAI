"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  type ExamBlueprint,
  type ExamCheckpoint,
  type ReportedResult,
  useCancelCheckpoint,
  useDeleteResult,
  useReportResult,
  useRequestCheckpoint,
  useResultConsent,
} from "@/lib/api/queries";

import { points } from "./labels";

const STATUS: Record<ExamCheckpoint["status"], string> = {
  requested: "Requested: we will propose a time",
  scheduled: "Scheduled",
  completed: "Done: the examiner's report is below",
  cancelled: "Cancelled",
};

const VERIFICATION: Record<string, string> = {
  unverified: "waiting for our check",
  verified: "checked",
  rejected: "couldn't be checked",
};

function localTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
}

/** A mock oral with a human examiner (PRD EXM-FR-08): request, then the time and link, then
 * the examiner's scores and report. */
export function CheckpointCard({
  blueprint,
  checkpoints,
}: {
  blueprint: ExamBlueprint;
  checkpoints: ExamCheckpoint[];
}) {
  const request = useRequestCheckpoint();
  const cancel = useCancelCheckpoint();
  const [availability, setAvailability] = useState("");
  const open = checkpoints.find((c) => c.status === "requested" || c.status === "scheduled");
  const done = checkpoints.filter((c) => c.status === "completed");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function submit(event: FormEvent) {
    event.preventDefault();
    request.mutate(
      { blueprint_id: blueprint.id, availability, time_zone: zone },
      {
        onSuccess: () => {
          toast.success("Mock oral requested");
          setAvailability("");
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <section
      aria-labelledby="oral-heading"
      className="space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="oral-heading" className="text-lg font-semibold">
          Mock oral with a human examiner
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          An examiner runs a {blueprint.short_name}-style speaking test with you by video call and
          writes a report with a score for each part. It is a practice judgement by a person, not an
          exam result.
        </p>
      </div>
      {open ? (
        <div className="space-y-2 text-sm">
          <p className="font-medium">{STATUS[open.status]}</p>
          {open.scheduled_at && <p>{localTime(open.scheduled_at)}</p>}
          {open.meeting_url && (
            <p>
              Video call:{" "}
              <a
                href={open.meeting_url}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-4 hover:underline"
              >
                {open.meeting_url}
              </a>
            </p>
          )}
          <p className="text-muted-foreground">Your times: {open.availability}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={cancel.isPending}
            onClick={() => cancel.mutate(open.id, { onError: (e) => toast.error(errorMessage(e)) })}
          >
            Cancel this request
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="oral-times">When can you take it?</Label>
            <Textarea
              id="oral-times"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="For example: weekday evenings after 6 pm, or Saturday mornings"
              required
              minLength={3}
              maxLength={1000}
            />
            <p className="text-xs text-muted-foreground">Times in your time zone ({zone}).</p>
          </div>
          <Button type="submit" disabled={request.isPending || availability.trim().length < 3}>
            {request.isPending && <Spinner label="Sending" />}
            Request a mock oral
          </Button>
        </form>
      )}
      {done.map((c) => (
        <div key={c.id} className="space-y-2 rounded-md border p-4 text-sm">
          <p className="font-medium">
            Report from {c.completed_at ? localTime(c.completed_at) : "your examiner"}
            {c.total_percent !== null && c.total_percent !== undefined
              ? `: ${c.total_percent}%`
              : ""}
          </p>
          <ul className="space-y-0.5">
            {c.scores.map((s) => (
              <li key={s.part_key}>
                {s.title}: {points(s.points)} of {points(s.max)}
              </li>
            ))}
          </ul>
          {c.report && <p className="whitespace-pre-line">{c.report}</p>}
        </div>
      ))}
    </section>
  );
}

/** Reporting an official result, opt-in, for calibration (PRD EXM-FR-09, EXM-NFR-05). */
export function ReportResult({
  blueprint,
  results,
}: {
  blueprint: ExamBlueprint;
  results: ReportedResult[];
}) {
  const consent = useResultConsent();
  const report = useReportResult();
  const remove = useDeleteResult();
  const [date, setDate] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [modules, setModules] = useState<
    Record<string, { passed: boolean; points: string; max: string }>
  >({});

  function submit(event: FormEvent) {
    event.preventDefault();
    const filled = Object.fromEntries(
      Object.entries(modules).map(([key, m]) => [
        key,
        {
          passed: m.passed,
          points: m.points ? Number(m.points.replace(",", ".")) : null,
          // With points but no maximum, the module's usual maximum (shown as the placeholder).
          max: m.max
            ? Number(m.max.replace(",", "."))
            : m.points
              ? (blueprint.modules.find((x) => x.key === key)?.reported_max ?? null)
              : null,
        },
      ]),
    );
    report.mutate(
      { blueprint_id: blueprint.id, exam_date: date, modules: filled, consent: true },
      {
        onSuccess: () => {
          toast.success("Thank you. Your result is saved.");
          setModules({});
          setAgreed(false);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <section
      id="report"
      aria-labelledby="report-heading"
      className="space-y-4 rounded-2xl border bg-card p-6 shadow-card"
    >
      <div className="space-y-1">
        <h2 id="report-heading" className="text-lg font-semibold">
          Took the real exam? Report your result
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          Optional. Real results are how DeutschAI checks whether its practice scores mean anything:
          until enough results match, every score stays a practice estimate.
        </p>
      </div>
      {results.length > 0 && (
        <ul className="space-y-2 text-sm">
          {results.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {r.blueprint_id === blueprint.id ? blueprint.short_name : r.blueprint_id},{" "}
                {new Date(`${r.exam_date}T12:00:00`).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                })}{" "}
                <span className="text-muted-foreground">({VERIFICATION[r.verification]})</span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove.mutate(r.id)}
                disabled={remove.isPending}
              >
                Delete
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2 sm:w-64">
          <Label htmlFor="result-date">Exam date</Label>
          <Input
            id="result-date"
            type="date"
            value={date}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">
            Your results (fill in the modules you know)
          </legend>
          {blueprint.modules.map((m) => {
            const value = modules[m.key];
            return (
              <div key={m.key} className="flex flex-wrap items-end gap-3">
                <div className="flex w-40 items-center gap-2">
                  <Checkbox
                    id={`result-${m.key}`}
                    checked={value !== undefined}
                    onCheckedChange={(v) =>
                      setModules((all) => {
                        const next = { ...all };
                        if (v === true) next[m.key] = { passed: true, points: "", max: "" };
                        else delete next[m.key];
                        return next;
                      })
                    }
                  />
                  <Label htmlFor={`result-${m.key}`} className="font-normal">
                    {m.title}
                  </Label>
                </div>
                {value && (
                  <>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id={`passed-${m.key}`}
                        checked={value.passed}
                        onCheckedChange={(v) =>
                          setModules((all) => ({
                            ...all,
                            [m.key]: { ...value, passed: v === true },
                          }))
                        }
                      />
                      <Label htmlFor={`passed-${m.key}`} className="font-normal">
                        Passed
                      </Label>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`points-${m.key}`} className="text-xs">
                        Points
                      </Label>
                      <Input
                        id={`points-${m.key}`}
                        inputMode="decimal"
                        className="w-24"
                        value={value.points}
                        onChange={(e) =>
                          setModules((all) => ({
                            ...all,
                            [m.key]: { ...value, points: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`max-${m.key}`} className="text-xs">
                        Out of
                      </Label>
                      <Input
                        id={`max-${m.key}`}
                        inputMode="decimal"
                        className="w-24"
                        value={value.max}
                        placeholder={String(m.reported_max)}
                        onChange={(e) =>
                          setModules((all) => ({
                            ...all,
                            [m.key]: { ...value, max: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </fieldset>
        <div className="flex max-w-prose items-start gap-2">
          <Checkbox
            id="result-consent"
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
          />
          <Label htmlFor="result-consent" className="leading-snug font-normal">
            {consent.data?.text ?? "I agree that DeutschAI stores this result for calibration."}
          </Label>
        </div>
        <Button
          type="submit"
          disabled={!agreed || !date || Object.keys(modules).length === 0 || report.isPending}
        >
          {report.isPending && <Spinner label="Saving" />}
          Report my result
        </Button>
      </form>
    </section>
  );
}
