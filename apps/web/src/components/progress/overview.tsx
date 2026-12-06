"use client";

import { BookOpenIcon, HeadphonesIcon, MicIcon, PenLineIcon, type LucideIcon } from "lucide-react";

import { ProgressRing } from "@deutschai/ui/progress-ring";
import { Skeleton } from "@deutschai/ui/skeleton";
import { useMe, useMotivation, type LearnerInsights } from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";

const SKILL_ICONS: Record<string, LucideIcon> = {
  listening: HeadphonesIcon,
  speaking: MicIcon,
  reading: BookOpenIcon,
  writing: PenLineIcon,
};

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });

/**
 * The top of the progress page, after the reference: the level with how far the lessons up to
 * the target have got, the skill estimates, and practice minutes this week. Every figure comes
 * from the learner's checked results.
 */
export function ProgressOverview({ data }: { data: LearnerInsights }) {
  const me = useMe();
  const level = me.data?.profile?.current_level ?? null;
  const done = data.activity.lessons_completed;
  const total = done + data.forecast.remaining_lessons;
  const share = total > 0 ? Math.round((done / total) * 100) : 0;
  const skills = (data.skills ?? []).filter((s) => s.key in SKILL_ICONS);
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.1fr)_minmax(0,1.15fr)]">
      <section
        aria-labelledby="level-card"
        className="flex flex-col items-center justify-center gap-3 rounded-3xl border bg-card p-6 text-center shadow-card"
      >
        <h2 id="level-card" className="sr-only">
          Your level
        </h2>
        <ProgressRing
          value={done}
          max={Math.max(total, 1)}
          size={148}
          thickness={12}
          label={`Lessons up to ${data.forecast.target_level}`}
          valueText={`${done} of ${total} lessons, ${share}%`}
        >
          <span className="leading-none">
            <span className="block font-heading text-5xl font-semibold">{level ?? "–"}</span>
            <span className="mt-1 block text-sm text-muted-foreground">({share}%)</span>
          </span>
        </ProgressRing>
        <p className="text-sm text-muted-foreground">
          {level ? levelNames[level] : "Level not set"}: {done} of {total} lessons up to{" "}
          {data.forecast.target_level}
        </p>
      </section>

      <section aria-labelledby="skills-card" className="rounded-3xl border bg-card p-6 shadow-card">
        <h2 id="skills-card" className="text-xl font-semibold">
          Skills
        </h2>
        {skills.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Skill estimates appear once you have answered enough exercises for each skill.
          </p>
        ) : (
          <ul className="mt-4 space-y-3.5">
            {skills.map((skill) => {
              const Icon = SKILL_ICONS[skill.key]!;
              const value = skill.estimate_percent;
              return (
                <li key={skill.key} className="flex items-center gap-3">
                  <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex justify-between text-sm">
                      <span className="font-medium">{skill.title}</span>
                      <span className="tabular-nums text-muted-foreground">
                        {value === null ? "Not enough answers" : `${value}%`}
                      </span>
                    </p>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-500"
                        style={{ width: `${value ?? 0}%` }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <WeekMinutes />
    </div>
  );
}

/** Practice minutes for the last seven days, as a small area chart with the total. */
function WeekMinutes() {
  const motivation = useMotivation();
  if (motivation.isPending) return <Skeleton className="h-64 rounded-3xl" />;
  if (motivation.isError || !motivation.data) return null;
  const week = motivation.data.week;
  const minutes = week.reduce((sum, d) => sum + d.minutes, 0);
  const top = Math.max(...week.map((d) => d.minutes), motivation.data.today.goal_minutes, 1);
  const w = 280;
  const h = 110;
  const x = (i: number) => (i / Math.max(week.length - 1, 1)) * w;
  const y = (m: number) => h - (m / top) * (h - 8) - 4;
  const line = week.map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(d.minutes)}`).join(" ");
  const goalY = y(motivation.data.today.goal_minutes);
  const hours = minutes / 60;
  return (
    <section aria-labelledby="time-card" className="rounded-3xl border bg-card p-6 shadow-card">
      <h2 id="time-card" className="font-sans text-sm font-semibold text-muted-foreground">
        Practice this week
      </h2>
      <p className="mt-1 font-heading text-3xl font-semibold">
        {hours >= 1 ? `${hours.toFixed(1)} hours` : `${minutes} minutes`}
      </p>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="mt-4 h-28 w-full overflow-visible"
        role="img"
        aria-label={`Minutes per day: ${week
          .map((d) => `${weekday.format(new Date(`${d.date}T00:00:00Z`))} ${d.minutes}`)
          .join(", ")}`}
      >
        <line
          x1={0}
          x2={w}
          y1={goalY}
          y2={goalY}
          className="stroke-stamp"
          strokeDasharray="4 4"
          strokeWidth={1.5}
        />
        <path d={`${line} L${w},${h} L0,${h} Z`} className="fill-secondary" />
        <path
          d={line}
          fill="none"
          className="stroke-primary"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {week.map((d, i) => (
          <circle key={d.date} cx={x(i)} cy={y(d.minutes)} r={3.5} className="fill-primary" />
        ))}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground" aria-hidden>
        {week.map((d) => (
          <span key={d.date}>{weekday.format(new Date(`${d.date}T00:00:00Z`)).slice(0, 2)}</span>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span
          className="inline-block h-0 w-4 border-t-[1.5px] border-dashed border-stamp"
          aria-hidden
        />
        Daily goal, {motivation.data.today.goal_minutes} minutes
      </p>
    </section>
  );
}
