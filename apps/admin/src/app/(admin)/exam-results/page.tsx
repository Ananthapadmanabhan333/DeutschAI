"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { formatRelative } from "@deutschai/domain";
import { FileCheck2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import {
  useCalibration,
  useReportedResults,
  useRunCalibration,
  useVerifyResult,
  type ReportedResult,
} from "@/lib/admin-api";

export default function ExamResultsPage() {
  const results = useReportedResults("unverified");
  const calibration = useCalibration();
  const run = useRunCalibration();
  return (
    <>
      <PageHeader
        title="Exam results"
        description="Official results learners reported, with their consent, to check DeutschAI's practice scores against reality. Verify a result only when you have seen proof (for example the certificate or the result letter). They are used only in aggregate."
      />
      <section aria-labelledby="unverified-title" className="space-y-3">
        <h2 id="unverified-title" className="text-xl font-semibold">
          Waiting for verification
        </h2>
        {results.isPending ? (
          <Skeleton className="h-24" />
        ) : results.isError ? (
          <ErrorState error={results.error} onRetry={() => void results.refetch()} />
        ) : results.data.length === 0 ? (
          <EmptyState
            icon={FileCheck2Icon}
            title="Nothing to verify"
            description="No new reports."
          />
        ) : (
          <ul className="space-y-3">
            {results.data.map((r) => (
              <ResultItem key={r.id} result={r} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="calibration-title" className="mt-10 space-y-3">
        <h2 id="calibration-title" className="text-xl font-semibold">
          Calibration
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          A module&apos;s readiness becomes an estimate (instead of a practice estimate) only when
          at least 200 verified results match earlier mocks with a rank correlation of 0.7 or more.
          It goes back below 0.6. Run it monthly, or after verifying a batch.
        </p>
        <Button
          type="button"
          disabled={run.isPending}
          onClick={() =>
            run.mutate(
              {},
              {
                onSuccess: () => toast.success("Calibration updated"),
                onError: (e) => toast.error(errorMessage(e)),
              },
            )
          }
        >
          {run.isPending && <Spinner label="Running" />}
          Run calibration now
        </Button>
        {calibration.data && calibration.data.length > 0 && (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="px-3 py-2">Exam</th>
                  <th className="px-3 py-2">Module</th>
                  <th className="px-3 py-2">Matched results</th>
                  <th className="px-3 py-2">Correlation</th>
                  <th className="px-3 py-2">Label</th>
                  <th className="px-3 py-2">Run</th>
                </tr>
              </thead>
              <tbody>
                {calibration.data.map((c) => (
                  <tr key={`${c.blueprint_id}-${c.module_key}`} className="border-b last:border-0">
                    <td className="px-3 py-2">{c.blueprint_id}</td>
                    <td className="px-3 py-2">{c.module_key}</td>
                    <td className="px-3 py-2 tabular-nums">{c.matched}</td>
                    <td className="px-3 py-2 tabular-nums">{c.rho ?? "–"}</td>
                    <td className="px-3 py-2">
                      {c.status === "calibrated"
                        ? `Readiness estimate ±${c.band_percent}`
                        : "Practice estimate"}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground">
                      {formatRelative(c.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function ResultItem({ result: r }: { result: ReportedResult }) {
  const verify = useVerifyResult(r.id);
  const [note, setNote] = useState("");
  function decide(verification: "verified" | "rejected") {
    verify.mutate(
      { verification, staff_note: note || null },
      {
        onSuccess: () => toast.success(verification === "verified" ? "Verified" : "Rejected"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  const modules = r.modules as Record<
    string,
    { passed: boolean; points: number | null; max: number | null }
  >;
  return (
    <li className="space-y-3 rounded-2xl border bg-card p-5 shadow-card">
      <p className="font-semibold">
        {r.blueprint_id} on {r.exam_date}{" "}
        <span className="text-sm font-normal text-muted-foreground">
          reported {formatRelative(r.created_at)}
        </span>
      </p>
      <ul className="text-sm">
        {Object.entries(modules).map(([key, m]) => (
          <li key={key}>
            {key}: {m.passed ? "passed" : "not passed"}
            {m.points !== null ? `, ${m.points} of ${m.max}` : ""}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-64 flex-1 space-y-1">
          <Label htmlFor={`note-${r.id}`}>What you checked</Label>
          <Input
            id={`note-${r.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="For example: saw the result letter by email"
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={verify.isPending}
          onClick={() => decide("verified")}
        >
          Verify
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={verify.isPending}
          onClick={() => decide("rejected")}
        >
          Reject
        </Button>
      </div>
    </li>
  );
}
