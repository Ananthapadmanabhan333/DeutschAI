"use client";

import {
  BookCheckIcon,
  ClockIcon,
  FlameIcon,
  LanguagesIcon,
  ScrollTextIcon,
} from "lucide-react";

import {
  useLessonProgress,
  useMistakeSummary,
  useMotivation,
  useReviewStats,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const weekdayFmt = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });

/**
 * Real-Data Learning Statistics Telemetry Panel:
 * Displays Study Time, Lessons Completed, Vocabulary Learned, Grammar Focus, Learning Streak,
 * and an animated 7-Day Weekly Learning Activity chart sourced exclusively from FastAPI.
 */
export function StatisticsPanel() {
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const reviews = useReviewStats();
  const mistakes = useMistakeSummary();

  const week = motivation.data?.week ?? [];
  const weekMinutes = week.reduce((sum, day) => sum + day.minutes, 0);
  const maxDayMinutes = Math.max(motivation.data?.today.goal_minutes ?? 15, ...week.map((d) => d.minutes), 1);

  const lessonsDone = (progress.data?.items ?? []).filter((p) => p.status === "completed").length;
  const vocabTotal = reviews.data?.total_cards ?? 0;
  const resolvedMistakeTypes = (mistakes.data ?? []).filter((m) => m.unresolved === 0).length;
  const streakCurrent = motivation.data?.streak.current ?? 0;

  const metrics = [
    {
      label: "Study time (7d)",
      value: `${weekMinutes} min`,
      hint: `${motivation.data?.today.minutes ?? 0} min today`,
      icon: ClockIcon,
    },
    {
      label: "Lessons completed",
      value: String(lessonsDone),
      hint: "Verified completions",
      icon: BookCheckIcon,
    },
    {
      label: "Vocabulary bank",
      value: String(vocabTotal),
      hint: `${reviews.data?.reviewed_today ?? 0} reviewed today`,
      icon: LanguagesIcon,
    },
    {
      label: "Grammar mastery",
      value: `${resolvedMistakeTypes}`,
      hint: "Clean error categories",
      icon: ScrollTextIcon,
    },
    {
      label: "Learning streak",
      value: `${streakCurrent}d`,
      hint: `Best ${motivation.data?.streak.longest ?? streakCurrent}d`,
      icon: FlameIcon,
    },
  ];

  return (
    <section
      aria-labelledby="statistics-panel-heading"
      className="rounded-3xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            Verified Performance Data
          </p>
          <h2 id="statistics-panel-heading" className="font-heading text-2xl font-semibold">
            Learning Statistics
          </h2>
        </div>
        <span className="text-xs text-muted-foreground">Live sync with your learning record</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {metrics.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex flex-col justify-between rounded-2xl border bg-background/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <dt className="text-xs font-medium text-muted-foreground">{item.label}</dt>
                  <Icon className="size-4 text-primary/80" aria-hidden />
                </div>
                <dd className="mt-2 font-heading text-2xl leading-none font-semibold tabular-nums">
                  {item.value}
                </dd>
                <p className="mt-1 text-[11px] text-muted-foreground">{item.hint}</p>
              </div>
            );
          })}
        </dl>

        {/* Weekly Activity Column Chart */}
        <div className="flex flex-col justify-between rounded-2xl border bg-muted/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Weekly Learning Activity</h3>
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {weekMinutes} min total
            </span>
          </div>
          {week.length === 0 ? (
            <p className="my-auto py-8 text-center text-xs text-muted-foreground">
              Complete your first lesson or flashcard session to plot your 7-day curve.
            </p>
          ) : (
            <div className="mt-4 flex h-32 items-end justify-between gap-2" role="img" aria-label={`Weekly study activity totaling ${weekMinutes} minutes`}>
              {week.map((day) => {
                const heightPct = Math.max(8, Math.round((day.minutes / maxDayMinutes) * 100));
                const dateObj = new Date(`${day.date}T00:00:00Z`);
                const label = Number.isNaN(dateObj.getTime())
                  ? day.date.slice(-2)
                  : weekdayFmt.format(dateObj);
                return (
                  <div key={day.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-medium text-muted-foreground tabular-nums">
                      {day.minutes > 0 ? `${day.minutes}m` : ""}
                    </span>
                    <div className="flex h-20 w-full items-end justify-center rounded-lg bg-secondary/60 p-1">
                      <div
                        className={cn(
                          "w-full origin-bottom rounded-md transition-all duration-500 motion-safe:animate-fill-column",
                          day.goal_met ? "bg-primary" : day.minutes > 0 ? "bg-stamp" : "bg-transparent",
                        )}
                        style={{ height: `${day.minutes > 0 ? heightPct : 0}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
