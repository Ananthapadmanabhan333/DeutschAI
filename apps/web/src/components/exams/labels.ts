import type { ExamPlan } from "@/lib/api/queries";

export type ReadinessStatus = "no_evidence" | "not_ready" | "getting_close" | "practice_ready";

export const STATUS_LABELS: Record<ReadinessStatus, string> = {
  no_evidence: "No mock yet",
  not_ready: "Not ready yet",
  getting_close: "Getting close",
  practice_ready: "Practice-ready",
};

export const STATUS_STYLES: Record<ReadinessStatus, string> = {
  no_evidence: "border-border text-muted-foreground",
  not_ready: "border-destructive/40 text-destructive",
  getting_close: "border-warning/50 text-warning",
  practice_ready: "border-success/50 text-success",
};

export const LABEL_NAMES = {
  practice_estimate: "Practice estimate",
  readiness_estimate: "Readiness estimate",
} as const;

export const SKILL_NAMES: Record<string, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
  language_elements: "Grammar and vocabulary",
};

export const TASK_NAMES: Record<string, string> = {
  single_choice: "Choose the answer",
  gap_fill: "Fill in the gaps",
  writing: "Write a text",
  speaking: "Speak",
};

/** What the plan's phase means for the learner, in one sentence. */
export function phaseText(plan: ExamPlan): string | null {
  const days = plan.days_left;
  if (days === null || days === undefined || plan.phase === null) return null;
  const left = `${days} day${days === 1 ? "" : "s"}`;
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

/** "1:05" for 65 seconds; "1:02:03" past an hour. */
export function countdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

export function points(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
