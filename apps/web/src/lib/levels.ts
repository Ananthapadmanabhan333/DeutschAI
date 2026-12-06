import type { CefrLevel } from "@/lib/api/queries";
import type { PhotoKey } from "@/lib/photos";

/** The CEFR levels this app covers. C2 is beyond the exams learners here prepare for. */
export const courseLevels: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1"];

/** The usual English name of each CEFR level. */
export const levelNames: Record<CefrLevel, string> = {
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper intermediate",
  C1: "Advanced",
  C2: "Proficient",
};

/**
 * The photo that stands for a level's courses: the same one on the catalogue card, the course
 * page and the dashboard's "Continue learning", so a course is recognisable wherever it shows.
 */
export function levelPhoto(level: CefrLevel): PhotoKey {
  if (level === "A1") return "landing";
  if (level === "A2") return "onboarding";
  return "auth";
}
