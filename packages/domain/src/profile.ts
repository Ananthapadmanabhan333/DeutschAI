import { cefrLevels } from "@deutschai/design-tokens";
import { z } from "zod";

import type { components } from "@deutschai/api-client";

import { findRoute } from "./routes.ts";

export type Profile = components["schemas"]["ProfileOut"];
export type ProfileInput = components["schemas"]["ProfileIn"];

const level = z.enum(cefrLevels);

export const profileSchema = z
  .object({
    route: z.string().min(1, "Choose the reason that fits best."),
    current_level: z.union([level, z.literal("none")]),
    target_level: z.union([level, z.literal("")]),
    target_exam: z.string(),
    exam_date: z.string(),
    explanation_language: z.enum(["en", "hi", "ml", "ta", "te"]),
    daily_goal_minutes: z.coerce.number<string | number>().int().min(5).max(240),
    display_name: z.string().trim().max(80, "Use 80 characters or fewer."),
  })
  .refine(
    (v) =>
      !v.target_level ||
      v.current_level === "none" ||
      cefrLevels.indexOf(v.target_level) >= cefrLevels.indexOf(v.current_level),
    { path: ["target_level"], message: "Your target can't be below the level you have now." },
  )
  .refine((v) => !v.exam_date || v.exam_date >= new Date().toISOString().slice(0, 10), {
    path: ["exam_date"],
    message: "Choose a date from today onwards.",
  });

export type ProfileValues = z.input<typeof profileSchema>;

export const emptyProfile: ProfileValues = {
  route: "",
  current_level: "none",
  target_level: "",
  target_exam: "",
  exam_date: "",
  explanation_language: "en",
  daily_goal_minutes: 15,
  display_name: "",
};

export function fromProfile(profile: Profile | null | undefined): ProfileValues {
  if (!profile) return emptyProfile;
  return {
    route: profile.route ?? "",
    current_level: profile.current_level ?? "none",
    target_level: profile.target_level ?? "",
    target_exam: profile.target_exam ?? "",
    exam_date: profile.exam_date ?? "",
    explanation_language: profile.explanation_language,
    daily_goal_minutes: profile.daily_goal_minutes,
    display_name: profile.display_name ?? "",
  };
}

/** The device's IANA time zone, used for daily goals and exam countdowns. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata";
  } catch {
    return "Asia/Kolkata";
  }
}

export function toProfileInput(values: ProfileValues, previous?: Profile | null): ProfileInput {
  const parsed = profileSchema.parse(values);
  return {
    route: (parsed.route || null) as ProfileInput["route"],
    current_level: parsed.current_level === "none" ? null : parsed.current_level,
    target_level: parsed.target_level || null,
    target_exam: parsed.target_exam || null,
    exam_date: parsed.exam_date || null,
    explanation_language: parsed.explanation_language,
    ui_language: previous?.ui_language ?? "en",
    daily_goal_minutes: parsed.daily_goal_minutes,
    display_name: parsed.display_name || null,
    timezone: previous?.timezone ?? deviceTimeZone(),
  };
}

/** The level a route usually needs, used to suggest a target when the learner picks it. */
export function suggestedTarget(routeId: string): ProfileValues["target_level"] {
  return findRoute(routeId)?.level ?? "";
}

/** Daily goal choices in minutes (PRD GAM-FR-01). A goal set earlier to another value stays
 * selectable, so saving the form never changes it unasked. */
export const GOAL_CHOICES = [5, 15, 30, 45, 60] as const;

export function goalChoices(current?: number): number[] {
  const choices: number[] = [...GOAL_CHOICES];
  if (current && !choices.includes(current)) choices.push(current);
  return choices.sort((a, b) => a - b);
}
