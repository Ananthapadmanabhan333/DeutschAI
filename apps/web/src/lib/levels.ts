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
 * The procedural architectural diorama that stands for a level's courses: matches the five
 * districts of the 3D Learning Map (A1 Village -> C1 University) across the catalogue, course
 * pages, and dashboard with zero network image requests.
 */
export function levelPhoto(level: CefrLevel): PhotoKey {
  switch (level) {
    case "A1":
      return "village";
    case "A2":
      return "station";
    case "B1":
      return "culture";
    case "B2":
      return "skyline";
    case "C1":
    case "C2":
      return "university";
  }
}
