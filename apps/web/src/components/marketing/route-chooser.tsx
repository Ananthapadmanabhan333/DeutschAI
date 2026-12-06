"use client";

import Link from "next/link";
import { useId, useState } from "react";

import { LevelLadder } from "@deutschai/ui/level-ladder";
import { Button } from "@deutschai/ui/button";
import { learnerRoutes, type RouteId } from "@deutschai/domain";
import { cn } from "@/lib/utils";

const shown = learnerRoutes.filter((route) => route.id !== "general");

/**
 * The landing page's signature: pick a reason for moving and the level ladder stamps the
 * German level that route asks for. Built as a radio group, so it works with arrow keys.
 */
export function RouteChooser() {
  const [selected, setSelected] = useState<RouteId>("nursing");
  const route = shown.find((r) => r.id === selected) ?? shown[0]!;
  const name = useId();
  const resultId = useId();
  return (
    <div className="rounded-2xl border bg-background p-5 shadow-card sm:p-7">
      <fieldset>
        <legend className="text-sm font-medium text-muted-foreground">
          Why are you learning German?
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {shown.map((r) => (
            <label
              key={r.id}
              className={cn(
                "cursor-pointer rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium transition-colors hover:border-input has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                selected === r.id &&
                  "border-primary bg-secondary text-secondary-foreground hover:border-primary",
              )}
            >
              <input
                type="radio"
                name={name}
                value={r.id}
                checked={selected === r.id}
                onChange={() => setSelected(r.id)}
                aria-controls={resultId}
                className="sr-only"
              />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div id={resultId} aria-live="polite" className="mt-8">
        <LevelLadder target={route.level} alsoAccepted={route.alsoAccepted} size="lg" />
        <p className="mt-6 font-heading text-2xl font-semibold">
          {route.level ? `Most applicants need ${route.level}.` : "No fixed level."}
        </p>
        <p className="mt-2 max-w-prose text-muted-foreground">{route.note}</p>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
        <p className="max-w-xs text-xs text-muted-foreground">
          Rules change. Confirm with the German mission or authority handling your application.
        </p>
        <Button asChild className="rounded-full px-5">
          <Link href={`/sign-up?route=${route.id}`}>Start with this goal</Link>
        </Button>
      </div>
    </div>
  );
}
