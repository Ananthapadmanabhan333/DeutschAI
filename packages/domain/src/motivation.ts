/** Shared wording for the daily goal, streak and exam countdown (docs/MOTIVATION.md). The
 * numbers come from the server; these only say what they mean, the same on web and mobile.
 * Copy is factual and never blames the learner (PRD GAM-NFR-01). */

export interface StreakFacts {
  current: number;
  longest: number;
  status: "done_today" | "keep_going" | "restart" | "new";
}

function days(n: number) {
  return `${n} ${n === 1 ? "day" : "days"}`;
}

/** What the streak means today; a streak that ended is never presented as a loss. */
export function streakLine(streak: StreakFacts): string {
  switch (streak.status) {
    case "done_today":
      return `${days(streak.current)} in a row, today included.`;
    case "keep_going":
      return `${days(streak.current)} in a row. Meet today's goal to make it ${streak.current + 1}.`;
    case "restart":
      return `Start a new streak today. Your longest so far: ${days(streak.longest)}.`;
    default:
      return "Meet today's goal to start a streak.";
  }
}

export interface PlanPhase {
  days_left?: number | null;
  phase?: "preparing" | "sprint" | "final_days" | "after_exam" | null;
}

/** What the exam plan's phase means for the learner, in one sentence. */
export function phaseText<T extends PlanPhase>(plan: T): string | null {
  const daysLeft = plan.days_left;
  if (daysLeft === null || daysLeft === undefined || !plan.phase) return null;
  const left = days(daysLeft);
  switch (plan.phase) {
    case "final_days":
      return `${left} to go. Keep it light: review what you know and rest. No new mock now.`;
    case "sprint":
      return `${left} to go: exam sprint. Take one timed mock a week and practise your weakest part.`;
    case "preparing":
      return `${left} to go. Work through your course; take a mock now and then to see the format.`;
    case "after_exam":
      return "Your exam date has passed. If you like, report your result below.";
    default:
      return null;
  }
}

/** "today", "tomorrow" or "in 12 days". */
export function whenText(daysLeft: number): string {
  return daysLeft <= 0 ? "today" : daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`;
}
