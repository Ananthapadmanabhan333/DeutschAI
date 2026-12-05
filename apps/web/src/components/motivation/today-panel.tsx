"use client";

import { streakLine } from "@deutschai/domain";
import { CheckIcon, SnowflakeIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";

import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { cn } from "@/lib/utils";
import { useMotivation } from "@/lib/api/queries";

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

function dayDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`);
}

/**
 * Today on the dashboard (PRD GAM-FR-01, 02, 04): practice minutes against the daily goal,
 * the streak with its free freezes, the last seven days and XP. New milestones are announced
 * once, when the server first reports them.
 */
export function TodayPanel() {
  const motivation = useMotivation();
  const milestones = motivation.data?.new_milestones;
  useEffect(() => {
    for (const m of milestones ?? []) {
      toast.success(`Milestone: ${m.title}`, { description: m.description });
    }
  }, [milestones]);

  if (motivation.isPending) return <Skeleton className="h-56 rounded-xl" />;
  if (motivation.isError)
    return <ErrorState error={motivation.error} onRetry={() => void motivation.refetch()} />;
  const { today, streak, week, xp_total } = motivation.data;
  const percent = Math.min(100, Math.round((today.minutes / today.goal_minutes) * 100));

  return (
    <section aria-labelledby="today-title" className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="today-title" className="text-xl font-semibold">
          Today
        </h2>
        <div className="flex gap-4 text-sm font-medium">
          <Link
            href="/achievements"
            className="inline-flex min-h-6 items-center text-primary underline-offset-4 hover:underline"
          >
            Milestones
          </Link>
          <Link
            href="/settings#goal"
            className="inline-flex min-h-6 items-center text-primary underline-offset-4 hover:underline"
          >
            Change daily goal
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <p className="font-heading text-4xl font-semibold tabular-nums">
            {today.minutes}
            <span className="text-lg font-normal text-muted-foreground">
              {" "}
              of {today.goal_minutes} minutes
            </span>
          </p>
          <div
            role="progressbar"
            aria-label="Today's practice"
            aria-valuemin={0}
            aria-valuemax={today.goal_minutes}
            aria-valuenow={Math.min(today.minutes, today.goal_minutes)}
            aria-valuetext={`${today.minutes} of ${today.goal_minutes} minutes`}
            className="h-2.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={cn("h-full rounded-full", today.goal_met ? "bg-success" : "bg-primary")}
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-sm">
            {today.goal_met
              ? "Today's goal is met."
              : `${today.minutes_left} ${today.minutes_left === 1 ? "minute" : "minutes"} to go.`}{" "}
            <span className="text-muted-foreground">
              {today.xp} XP today, {xp_total.toLocaleString("en")} in all.
            </span>
          </p>
          <details className="text-sm text-muted-foreground">
            <summary className="flex min-h-6 cursor-pointer items-center select-none hover:text-foreground">
              How minutes are counted
            </summary>
            <p className="mt-2 max-w-prose">
              From work you finish, not time in the app: about 3 minutes a lesson, half a minute an
              answered question, a quarter a review card, 10 a written text, 2 a spoken answer, and
              the real time of mock parts and recordings. Work done offline counts on the day you
              did it once it uploads.
            </p>
          </details>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">
            <span className="font-heading text-2xl font-semibold tabular-nums">
              {streak.current}
            </span>{" "}
            day streak
          </p>
          <p className="text-sm text-muted-foreground">{streakLine(streak)}</p>
          <ol aria-label="The last seven days" className="flex gap-1.5">
            {week.map((d) => {
              const isToday = d.date === today.date;
              const state = d.goal_met
                ? "goal met"
                : d.frozen
                  ? "covered by a free freeze"
                  : d.minutes > 0
                    ? `${d.minutes} of ${d.goal_minutes} minutes`
                    : isToday
                      ? "not yet"
                      : "no practice";
              return (
                <li
                  key={d.date}
                  aria-label={`${longDay.format(dayDate(d.date))}: ${state}`}
                  className="flex flex-1 flex-col items-center gap-1"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-8 items-center justify-center rounded-full border text-xs",
                      d.goal_met && "border-success bg-success text-success-foreground",
                      d.frozen && "border-dashed border-primary text-primary",
                      !d.goal_met && !d.frozen && d.minutes > 0 && "border-primary/60",
                      isToday && !d.goal_met && "ring-2 ring-primary/30",
                    )}
                  >
                    {d.goal_met ? (
                      <CheckIcon className="size-4" />
                    ) : d.frozen ? (
                      <SnowflakeIcon className="size-4" />
                    ) : null}
                  </span>
                  <span aria-hidden className="text-xs text-muted-foreground">
                    {weekday.format(dayDate(d.date)).slice(0, 2)}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-muted-foreground">
            {streak.freezes_left} of {streak.freezes_per_month} free freezes left this month. A
            freeze covers a missed day automatically; freezes are never sold.
          </p>
        </div>
      </div>
    </section>
  );
}
