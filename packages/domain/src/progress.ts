/** Shared wording for progress trends and the weekly summary (docs/ANALYTICS.md), the same on
 * web and mobile. Figures come from the server; these only say what they mean, as facts. */

import { mistakeCategoryLabels } from "./routes.ts";

export interface MistakeTrendFacts {
  category: string;
  unresolved: number;
  total: number;
  last_14_days?: number;
  previous_14_days?: number;
}

export type Trend = "new" | "rising" | "falling" | "steady" | "quiet";

export function trendOf(last: number, previous: number): Trend {
  if (last === 0 && previous === 0) return "quiet";
  if (previous === 0) return "new";
  if (last > previous) return "rising";
  if (last < previous) return "falling";
  return "steady";
}

/** "8 in the last 2 weeks, up from 3" and so on. */
export function trendText(item: MistakeTrendFacts): string {
  const last = item.last_14_days ?? 0;
  const previous = item.previous_14_days ?? 0;
  const head = `${last} in the last 2 weeks`;
  switch (trendOf(last, previous)) {
    case "quiet":
      return "None in the last 4 weeks";
    case "new":
      return `${head}, none the 2 weeks before`;
    case "rising":
      return `${head}, up from ${previous}`;
    case "falling":
      return `${head}, down from ${previous}`;
    default:
      return `${head}, the same as the 2 weeks before`;
  }
}

/** The learner's most frequent mistake types (ANL-FR-03): recent ones first, at most five. */
export function topMistakes<T extends MistakeTrendFacts>(items: T[], n = 5): T[] {
  return [...items]
    .filter((i) => i.total > 0)
    .sort(
      (a, b) =>
        (b.last_14_days ?? 0) - (a.last_14_days ?? 0) ||
        b.unresolved - a.unresolved ||
        b.total - a.total,
    )
    .slice(0, n);
}

export function categoryLabel(category: string): string {
  return mistakeCategoryLabels[category] ?? category.replaceAll("_", " ");
}

export interface WeekFacts {
  minutes: number;
  planned_minutes: number;
  days_goal_met: number;
  active_days: number;
  lessons_completed: number;
  texts_written: number;
  speaking_tasks: number;
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Practice against the plan (ANL-FR-04): "95 of 105 planned minutes; goal met on 4 days." */
export function planLine(week: WeekFacts): string {
  if (week.active_days === 0) return `No practice yet; ${week.planned_minutes} minutes planned.`;
  return `${week.minutes} of ${week.planned_minutes} planned minutes; goal met on ${plural(week.days_goal_met, "day")}.`;
}

/** What was done: "5 active days, 3 lessons, 2 texts or spoken answers". */
export function doneLine(week: WeekFacts): string {
  const parts = [plural(week.active_days, "active day")];
  if (week.lessons_completed) parts.push(plural(week.lessons_completed, "lesson"));
  const produced = week.texts_written + week.speaking_tasks;
  if (produced)
    parts.push(
      `${produced} ${produced === 1 ? "text or spoken answer" : "texts or spoken answers"}`,
    );
  return parts.join(", ");
}
