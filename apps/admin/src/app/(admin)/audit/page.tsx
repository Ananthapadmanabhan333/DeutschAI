"use client";

import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { ScrollTextIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { PageHeader } from "@/components/page-header";
import { type AuditEvent, useAudit } from "@/lib/ops-api";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const when = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "medium" });

/** The audit log (PRD CMS-FR-14): every staff change and every look at a learner's data. It
 * can't be edited or deleted, not even by administrators. */
export default function AuditPage() {
  const [form, setForm] = useState({ actor: "", target: "", action: "" });
  const [filters, setFilters] = useState(form);
  const audit = useAudit(filters);
  const invalid = [form.actor, form.target].some((v) => v && !UUID.test(v.trim()));
  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every change staff made and every time someone opened a learner's data, newest first. Entries can't be changed or deleted."
      />
      <form
        className="mb-6 grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid)
            setFilters({
              actor: form.actor.trim(),
              target: form.target.trim(),
              action: form.action.trim(),
            });
        }}
      >
        {(
          [
            ["actor", "Who (user ID)"],
            ["target", "About (ID)"],
            ["action", "Action contains"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`audit-${key}`}>{label}</Label>
            <Input
              id={`audit-${key}`}
              value={form[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              autoComplete="off"
            />
          </div>
        ))}
        <Button type="submit" disabled={invalid}>
          Filter
        </Button>
      </form>
      {invalid && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          Who and About take a full ID.
        </p>
      )}
      {audit.isPending ? (
        <Skeleton className="h-64" />
      ) : audit.isError ? (
        <ErrorState error={audit.error} onRetry={() => void audit.refetch()} />
      ) : audit.data.items.length === 0 ? (
        <EmptyState
          icon={ScrollTextIcon}
          title="No entries"
          description="Nothing matches these filters."
        />
      ) : (
        <ol className="divide-y rounded-2xl border bg-card shadow-card" aria-label="Audit entries">
          {audit.data.items.map((e) => (
            <Entry key={e.id} event={e} />
          ))}
        </ol>
      )}
    </>
  );
}

function Entry({ event: e }: { event: AuditEvent }) {
  return (
    <li className="space-y-1 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono font-medium">{e.action}</span>
        <time dateTime={e.occurred_at} className="text-xs text-muted-foreground">
          {when.format(new Date(e.occurred_at))}
        </time>
      </div>
      <p className="text-muted-foreground">
        By{" "}
        <Link
          href={`/users/${e.actor_id}`}
          className="font-mono text-primary underline-offset-4 hover:underline"
        >
          {e.actor_id.slice(0, 8)}
        </Link>{" "}
        ({e.actor_roles.join(", ").replaceAll("_", " ") || "no role"})
        {e.target_id && (
          <>
            {" "}
            on <span className="font-mono">{e.target_id.slice(0, 8)}</span>
          </>
        )}
      </p>
      {e.reason && <p>Reason: {e.reason}</p>}
      {e.body && (
        <details>
          <summary className="cursor-pointer text-muted-foreground">Request</summary>
          <pre className="mt-1 max-h-64 overflow-auto rounded bg-muted/40 p-2 text-xs whitespace-pre-wrap">
            {JSON.stringify(e.body, null, 2)}
          </pre>
        </details>
      )}
    </li>
  );
}
