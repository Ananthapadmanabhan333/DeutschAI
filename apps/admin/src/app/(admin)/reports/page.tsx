"use client";

import { formatRelative } from "@deutschai/domain";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { FlagIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";
import { useReportCounts, useReports } from "@/lib/ops-api";

import { CATEGORY_NAMES, FEATURE_NAMES, STATUS_NAMES } from "./labels";

const TABS = [
  { value: "new", label: "New" },
  { value: "in_review", label: "In review" },
  { value: "", label: "All" },
];

/** Learners' reports on AI answers (PRD CMS-FR-12), oldest concerns first to reach. */
export default function ReportsPage() {
  const [status, setStatus] = useState("new");
  const [feature, setFeature] = useState("");
  const reports = useReports(status, feature);
  const counts = useReportCounts();
  return (
    <>
      <PageHeader
        title="AI reports"
        description="Answers learners said look wrong, with what the AI was given and what it said. Fix the cause (content, prompt or evaluation set), close the report with a note, and reply when it helps the learner."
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
          Feature
          <select
            value={feature}
            onChange={(e) => setFeature(e.target.value)}
            className="h-9 rounded-md border bg-card px-2"
          >
            <option value="">All</option>
            {Object.entries(FEATURE_NAMES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {reports.isPending ? (
        <Skeleton className="h-48" />
      ) : reports.isError ? (
        <ErrorState error={reports.error} onRetry={() => void reports.refetch()} />
      ) : reports.data.items.length === 0 ? (
        <EmptyState
          icon={FlagIcon}
          title="Nothing here"
          description="No reports with this status."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card" aria-label="Reports">
          {reports.data.items.map((r) => (
            <li key={r.id}>
              <Link
                href={`/reports/${r.id}`}
                className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 hover:bg-accent"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">
                    {FEATURE_NAMES[r.feature]}: {CATEGORY_NAMES[r.category]}
                  </span>
                  {r.comment && (
                    <span className="block truncate text-sm text-muted-foreground">
                      &ldquo;{r.comment}&rdquo;
                    </span>
                  )}
                </span>
                <span className="text-sm">{STATUS_NAMES[r.status]}</span>
                <span className="text-xs text-muted-foreground">
                  {formatRelative(r.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
