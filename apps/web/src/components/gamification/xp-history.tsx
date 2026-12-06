"use client";

import type { CSSProperties } from "react";

import type { XpSummary } from "@/lib/api/gamification";
import { cn } from "@/lib/utils";

export const sourceNames: Record<string, string> = {
  lessons: "Lessons and tests",
  recognition: "Answers and reviews",
  mistakes: "Mistakes fixed",
  listening: "Listening",
  writing: "Writing",
  speaking: "Speaking",
  tutor: "AI tutor",
  exams: "Exam practice",
  quests: "Quest bonuses",
};

const dayLabel = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", timeZone: "UTC" });
const date = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Totals by source over the days given, largest first. */
export function sourceTotals(days: XpSummary["days"]): { source: string; xp: number }[] {
  const totals = new Map<string, number>();
  for (const day of days) {
    for (const [source, xp] of Object.entries(day.sources)) {
      totals.set(source, (totals.get(source) ?? 0) + xp);
    }
  }
  return [...totals]
    .map(([source, xp]) => ({ source, xp }))
    .filter((t) => t.xp > 0)
    .sort((a, b) => b.xp - a.xp);
}

/**
 * The last 30 days of XP (animation stage 6): a bar a day, growing in left to right on first
 * view, and where the XP came from. The bars are a picture; the sentence above them and the
 * list beside them carry the figures for screen readers.
 */
export function XpHistory({ days }: { days: XpSummary["days"] }) {
  const month = days.reduce((sum, d) => sum + d.xp, 0);
  const best = days.reduce((top, d) => (d.xp > top.xp ? d : top), days[0]!);
  const active = days.filter((d) => d.xp > 0).length;
  const peak = Math.max(1, ...days.map((d) => d.xp));
  const sources = sourceTotals(days);
  const largest = Math.max(1, ...sources.map((s) => s.xp));
  return (
    <section
      aria-labelledby="xp-history-title"
      className="rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <h2 id="xp-history-title" className="text-2xl font-semibold">
        Your last 30 days
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {month > 0
          ? `${month.toLocaleString("en")} XP on ${active} ${active === 1 ? "day" : "days"}. Best day: ${dayLabel.format(date(best.date))}, ${best.xp} XP.`
          : "No XP in the last 30 days yet. A lesson earns 10, and today's quests add more."}
      </p>
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div aria-hidden className="min-w-0">
          <div className="flex h-40 items-end gap-[3px] border-b">
            {days.map((day, index) => {
              const isToday = index === days.length - 1;
              return (
                <div
                  key={day.date}
                  title={`${dayLabel.format(date(day.date))}: ${day.xp} XP`}
                  className="flex h-full flex-1 items-end"
                >
                  <span
                    className={cn(
                      "block w-full origin-bottom rounded-t-sm motion-safe:animate-fill-column",
                      day.xp === 0 ? "bg-secondary" : isToday ? "bg-stamp" : "bg-primary/75",
                    )}
                    style={
                      {
                        height: day.xp === 0 ? 2 : `${Math.max(4, (day.xp / peak) * 100)}%`,
                        animationDelay: `${index * 12}ms`,
                      } as CSSProperties
                    }
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{dayLabel.format(date(days[0]!.date))}</span>
            <span>Today</span>
          </div>
        </div>
        <div>
          <h3 className="text-sm font-medium">Where it came from</h3>
          {sources.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Nothing yet.</p>
          ) : (
            <ul className="mt-2 space-y-2" aria-label="XP by kind of work, last 30 days">
              {sources.map(({ source, xp }) => (
                <li key={source} className="text-sm">
                  <div className="flex justify-between gap-3">
                    <span>{sourceNames[source] ?? source}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {xp.toLocaleString("en")} XP
                    </span>
                  </div>
                  <span
                    aria-hidden
                    className="mt-1 block h-1.5 overflow-hidden rounded-full bg-secondary"
                  >
                    <span
                      className={cn(
                        "block h-full origin-left rounded-full motion-safe:animate-fill-bar",
                        source === "quests" ? "bg-stamp" : "bg-primary",
                      )}
                      style={{ width: `${(xp / largest) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
