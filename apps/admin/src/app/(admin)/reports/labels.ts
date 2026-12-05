import type { Report } from "@/lib/ops-api";

export const STATUS_NAMES: Record<Report["status"], string> = {
  new: "New",
  in_review: "In review",
  fixed: "Fixed",
  not_a_problem: "Not a problem",
  duplicate: "Duplicate",
};

export const CATEGORY_NAMES: Record<Report["category"], string> = {
  wrong_german: "Wrong German",
  wrong_explanation: "Wrong explanation",
  wrong_score: "Unfair score or correction",
  misheard: "Speech misheard",
  unclear: "Unclear",
  inappropriate: "Inappropriate",
  other: "Other",
};

export const FEATURE_NAMES: Record<Report["feature"], string> = {
  tutor: "Tutor",
  writing: "Writing",
  speaking: "Speaking",
};
