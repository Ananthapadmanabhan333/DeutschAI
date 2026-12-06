"use client";

import { streakLine } from "@deutschai/domain";
import { CheckIcon, SnowflakeIcon, TargetIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";

import { ErrorState } from "@deutschai/ui/error-state";
import { IconTile } from "@deutschai/ui/icon-tile";
import { ProgressRing } from "@deutschai/ui/progress-ring";
import { Skeleton } from "@deutschai/ui/skeleton";
import { cn } from "@/lib/utils";
import { useMotivation } from "@/lib/api/queries";
import { useCountUp } from "@/lib/use-count-up";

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
 * "Today's goal" on the dashboard (PRD GAM-FR-01, 02, 04): practice minutes against the daily
 * goal as a ring, today's tasks beside it (`children`), the streak with its free freezes and
 * the last seven days, and XP. New milestones are announced once, when the server first
 * reports them.
 */
export function TodayPanel({ children }: { children?: ReactNode }) {
  const motivation = useMotivation();
  const milestones = motivation.data?.new_milestones;
  useEffect(() => {
    for (const m of milestones ?? []) {
      toast.success(`Milestone: ${m.title}`, { description: m.description });
    }
  }, [milestones]);

  if (motivation.isPending) return <Skeleton className="h-80 rounded-2xl" />;
  if (motivation.isError)
    return <ErrorState error={motivation.error} onRetry={() => void motivation.refetch()} />;
  const { today, streak, week, xp_total } = motivation.data;

  return (
    <section
      aria-labelledby="today-title"
      className="flex h-full flex-col rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="flex items-center gap-3">
        <IconTile icon={TargetIcon} tone="terracotta" className="rounded-full" />
        <h2 id="today-title" className="text-2xl font-semibold">
          Today&apos;s goal
        </h2>
        <Link
          href="/settings#goal"
          className="ml-auto inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Change
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
        <ProgressRing
          value={Math.min(today.minutes, today.goal_minutes)}
          max={today.goal_minutes}
          size={112}
          thickness={9}
          label="Today's practice"
          valueText={`${today.minutes} of ${today.goal_minutes} minutes`}
        >
          <span className="leading-none">
            <span className="block font-heading text-3xl font-semibold tabular-nums">
              <FillingCount value={today.minutes} />/{today.goal_minutes}
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">minutes</span>
          </span>
        </ProgressRing>
        {children && <div className="min-w-44 flex-1">{children}</div>}
      </div>

      <p className="mt-4 text-sm">
        {today.goal_met
          ? "Today's goal is met."
          : `${today.minutes_left} ${today.minutes_left === 1 ? "minute" : "minutes"} to go.`}{" "}
        <span className="text-muted-foreground">
          {today.xp} XP today, {xp_total.toLocaleString("en")} in all.
        </span>
      </p>

      <div className="mt-5 space-y-3 border-t pt-5">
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
                    d.goal_met && "border-primary bg-primary text-primary-foreground",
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
          {streak.freezes_left} of {streak.freezes_per_month} free freezes left this month. A freeze
          covers a missed day automatically; freezes are never sold.
        </p>
        <details className="text-xs text-muted-foreground">
          <summary className="flex min-h-6 cursor-pointer items-center select-none hover:text-foreground">
            How minutes are counted
          </summary>
          <p className="mt-2 max-w-prose">
            From work you finish, not time in the app: about 3 minutes a lesson, half a minute an
            answered question, a quarter a review card, 10 a written text, 2 a spoken answer, and
            the real time of mock parts and recordings. Work done offline counts on the day you did
            it once it uploads.
          </p>
        </details>
      </div>
    </section>
  );
}

/** The minutes in the ring's centre, counting up from zero while the ring fills. */
function FillingCount({ value }: { value: number }) {
  return <>{useCountUp(value, { from: 0 })}</>;
}
