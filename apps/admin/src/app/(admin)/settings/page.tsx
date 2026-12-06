"use client";

import { formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/page-header";
import { ReasonDialog } from "@/components/reason-dialog";
import { type ConfigItem, useConfig, useSetConfig } from "@/lib/ops-api";

/**
 * Settings that change without a release (PRD CMS-FR-10): feature switches, limits, the streak
 * rules and the oldest supported app. Changes reach every server within 30 seconds and are
 * recorded with their reason. Prices and plans come with monetisation.
 */
export default function SettingsPage() {
  const config = useConfig();
  if (config.isPending) return <Skeleton className="h-96" />;
  if (config.isError)
    return <ErrorState error={config.error} onRetry={() => void config.refetch()} />;
  const groups = [...new Set(config.data.map((c) => c.group))];
  return (
    <>
      <PageHeader
        title="Settings"
        description="Changes reach every server within 30 seconds, without an app release. Each one asks why and is kept in the audit log. Reset goes back to the deployment's value."
      />
      <div className="space-y-10">
        {groups.map((group) => (
          <section key={group} aria-labelledby={`group-${group}`} className="space-y-3">
            <h2 id={`group-${group}`} className="text-xl font-semibold">
              {group}
            </h2>
            <ul className="divide-y rounded-2xl border bg-card shadow-card">
              {config.data
                .filter((c) => c.group === group)
                .map((c) => (
                  <ConfigRow key={c.key} item={c} />
                ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** A value as people read it: switches as on or paused. */
function shown(item: ConfigItem, value: unknown): string {
  if (item.type === "bool") return value ? "on" : "paused";
  return String(value);
}

function ConfigRow({ item }: { item: ConfigItem }) {
  const save = useSetConfig();
  const [draft, setDraft] = useState(String(item.effective));
  const [pending, setPending] = useState<{ value: unknown; label: string } | null>(null);
  const isBool = item.type === "bool";
  const changed = !isBool && draft !== String(item.effective);
  const inputId = `config-${item.key}`;
  function parse(): unknown {
    if (item.type === "int") return Number.parseInt(draft, 10);
    if (item.type === "float") return Number.parseFloat(draft);
    return draft.trim();
  }
  return (
    <li className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_18rem] sm:items-center">
      <div className="space-y-0.5">
        <Label htmlFor={inputId} className="font-medium">
          {item.label}
        </Label>
        <p className="text-sm text-muted-foreground">{item.help}</p>
        <p className="text-xs text-muted-foreground">
          {item.value === null || item.value === undefined
            ? `Default: ${shown(item, item.default)}`
            : `Changed ${item.updated_at ? formatRelative(item.updated_at) : ""} (default ${shown(item, item.default)})`}
        </p>
      </div>
      <div className="flex items-center justify-end gap-2">
        {isBool ? (
          <span className="flex items-center gap-2 text-sm">
            <Checkbox
              id={inputId}
              checked={Boolean(item.effective)}
              onCheckedChange={(on) =>
                setPending({
                  value: on === true,
                  label: on === true ? `Turn on ${item.label}` : `Pause ${item.label}`,
                })
              }
            />
            {item.effective ? "On" : "Paused"}
          </span>
        ) : (
          <>
            <Input
              id={inputId}
              value={draft}
              inputMode={item.type === "str" ? "text" : "decimal"}
              onChange={(e) => setDraft(e.target.value)}
              className="w-32"
            />
            <Button
              size="sm"
              disabled={!changed}
              onClick={() => setPending({ value: parse(), label: `Change ${item.label}` })}
            >
              Save
            </Button>
          </>
        )}
        {item.value !== null && item.value !== undefined && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPending({ value: null, label: `Reset ${item.label}` })}
          >
            Reset
          </Button>
        )}
      </div>
      <ReasonDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title={pending?.label ?? ""}
        description={
          pending?.value === null
            ? `Goes back to the deployment's value (${shown(item, item.default)}).`
            : `New value: ${shown(item, pending?.value)}. Every server uses it within 30 seconds.`
        }
        confirmLabel="Apply"
        destructive={pending?.value === false}
        busy={save.isPending}
        onConfirm={(reason) =>
          pending &&
          save.mutate(
            { key: item.key, value: pending.value, reason },
            {
              onSuccess: (items) => {
                const updated = items.find((i) => i.key === item.key);
                if (updated) setDraft(String(updated.effective));
                toast.success("Setting saved");
                setPending(null);
              },
              onError: (e) => toast.error(errorMessage(e)),
            },
          )
        }
      />
    </li>
  );
}
