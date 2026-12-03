import { CalendarIcon, ClockIcon } from "lucide-react";
import Link from "next/link";

import { LevelLadder } from "@deutschai/ui/level-ladder";
import type { Profile } from "@/lib/api/queries";
import { daysUntil, formatDate, examLabel, findRoute } from "@deutschai/domain";

function examLine(profile: Profile): string {
  const exam = examLabel(profile.target_exam);
  const level = profile.target_level;
  const name = exam
    ? `${exam}${level ? ` ${level}` : ""}`
    : level
      ? `Level ${level}`
      : "No exam chosen yet";
  if (!profile.exam_date) return name;
  const days = daysUntil(profile.exam_date);
  const when =
    days > 1
      ? `in ${days} days`
      : days === 1
        ? "tomorrow"
        : days === 0
          ? "today"
          : "date has passed";
  return `${name} on ${formatDate(profile.exam_date)}, ${when}`;
}

/** The learner's goal: route, level ladder (current to target), exam and daily practice. */
export function GoalPanel({ profile }: { profile: Profile }) {
  const route = findRoute(profile.route);
  return (
    <section aria-labelledby="goal-title" className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 id="goal-title" className="text-xl font-semibold">
            {route?.label ?? "Your goal"}
          </h2>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarIcon className="size-4" aria-hidden />
            {examLine(profile)}
          </p>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <ClockIcon className="size-4" aria-hidden />
            {profile.daily_goal_minutes} minutes of practice a day
          </p>
        </div>
        <Link
          href="/settings"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Change goal
        </Link>
      </div>
      <LevelLadder
        className="mt-6"
        current={profile.current_level ?? null}
        target={profile.target_level ?? null}
        size="lg"
      />
    </section>
  );
}
