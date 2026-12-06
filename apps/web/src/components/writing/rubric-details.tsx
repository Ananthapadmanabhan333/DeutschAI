"use client";

import { Button } from "@deutschai/ui/button";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { useRubric } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

/** The rubric a text is scored with: its criteria and bands, and what it is (and isn't). */
export function RubricDetails({ id, version }: { id: string; version: number }) {
  const [open, setOpen] = useState(false);
  const rubric = useRubric(id, version, open);
  return (
    <section className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 h-8"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <ChevronDownIcon className={cn("transition-transform", open && "rotate-180")} aria-hidden />
        How this is scored
      </Button>
      {open && rubric.data && (
        <div className="space-y-3 text-sm">
          <p className="font-medium">
            {rubric.data.title}, version {rubric.data.version}
          </p>
          <p className="text-muted-foreground">{rubric.data.basis}</p>
          <ul className="space-y-2">
            {rubric.data.criteria.map((c) => (
              <li key={c.id}>
                <p className="font-medium">
                  {c.name} <span className="text-muted-foreground">(0 to {c.max})</span>
                </p>
                <p className="text-muted-foreground">Top band: {c.bands[c.max]}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open && rubric.isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
    </section>
  );
}
