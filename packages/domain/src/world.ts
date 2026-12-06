/**
 * The learning map (animation stages 5 and 9): one district per CEFR level from A1 to C1,
 * worked out from the learner's real course progress. Pure, so every screen and the tests read
 * the same answer. Nothing here is a reward: it only arranges courses the learner can already
 * open in the catalogue.
 *
 * The same rule as `apps/web/src/lib/world.ts` (stage 5), shared here so the mobile map
 * (stage 9) cannot drift from it. The web app can import it from here instead of its own copy.
 */

import type { CefrLevel } from "@deutschai/design-tokens";

/** The levels with a district; C2 is beyond the exams learners here prepare for. */
export const worldLevels = ["A1", "A2", "B1", "B2", "C1"] as const;
export type WorldLevel = (typeof worldLevels)[number];

/** The share of a level's lessons that opens the next district. */
export const OPENS_AT = 0.8;

export type DistrictState = "done" | "open" | "locked";

export interface DistrictPlace {
  level: WorldLevel;
  article: "der" | "die" | "das";
  noun: string;
  english: string;
  /** What the district looks like, in one phrase, for the list and screen readers. */
  scene: string;
}

/** The five districts in order, A1 nearest. */
export const districtPlaces: readonly DistrictPlace[] = [
  {
    level: "A1",
    article: "das",
    noun: "Dorf",
    english: "village",
    scene: "half-timbered houses around a church",
  },
  {
    level: "A2",
    article: "die",
    noun: "Kleinstadt",
    english: "small town",
    scene: "a main street and the Bahnhof",
  },
  {
    level: "B1",
    article: "das",
    noun: "Kulturviertel",
    english: "cultural quarter",
    scene: "a museum with columns on a square",
  },
  {
    level: "B2",
    article: "das",
    noun: "Geschäftsviertel",
    english: "business district",
    scene: "office towers beside old townhouses",
  },
  {
    level: "C1",
    article: "die",
    noun: "Universität",
    english: "university",
    scene: "a university hall with a clock tower on the hill",
  },
];

export interface WorldLesson {
  id: string;
  title: string;
}

export interface WorldCourseInput {
  id: string;
  title: string;
  level: CefrLevel;
  /** In course order, or null while the course's lessons are still loading. */
  lessons: WorldLesson[] | null;
}

export interface WorldCourse {
  id: string;
  title: string;
  lessons: number;
  done: number;
  /** The first lesson not yet completed; null when the course is finished or still loading. */
  next: WorldLesson | null;
  loading: boolean;
}

export interface District extends DistrictPlace {
  state: DistrictState;
  courses: WorldCourse[];
  lessons: number;
  done: number;
  /** Why a locked district is locked and what opens it; null when open. */
  opensWhen: string | null;
}

export interface World {
  districts: District[];
  /** The district to show first: the first open one with lessons still to do. */
  focus: WorldLevel;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Districts up to the learner's current level are open. Beyond it, a district opens once
 * `OPENS_AT` of the level before it is done. A district is done when it has lessons and all
 * of them are completed.
 */
export function buildWorld({
  courses,
  completed,
  currentLevel,
}: {
  courses: WorldCourseInput[];
  completed: ReadonlySet<string>;
  currentLevel: CefrLevel | null | undefined;
}): World {
  const placement =
    currentLevel === "C2"
      ? worldLevels.length - 1
      : worldLevels.indexOf((currentLevel ?? "A1") as WorldLevel);
  const reached = Math.max(0, placement);

  const districts: District[] = [];
  districtPlaces.forEach((place, index) => {
    const own = courses
      .filter((course) => course.level === place.level)
      .map((course): WorldCourse => {
        const lessons = course.lessons ?? [];
        const done = lessons.filter((lesson) => completed.has(lesson.id)).length;
        return {
          id: course.id,
          title: course.title,
          lessons: lessons.length,
          done,
          next: lessons.find((lesson) => !completed.has(lesson.id)) ?? null,
          loading: course.lessons === null,
        };
      });
    const lessons = own.reduce((sum, course) => sum + course.lessons, 0);
    const done = own.reduce((sum, course) => sum + course.done, 0);

    const before = districts[index - 1];
    const openedByProgress =
      before !== undefined && before.lessons > 0 && before.done >= before.lessons * OPENS_AT;
    const open = index <= reached || openedByProgress;

    let opensWhen: string | null = null;
    if (!open && before) {
      if (before.lessons === 0) {
        opensWhen = `Opens once ${before.level} has published courses and you've finished most of them, or when your current level is ${place.level}.`;
      } else {
        const needed = Math.ceil(before.lessons * OPENS_AT) - before.done;
        opensWhen = `Opens after ${plural(needed, "more lesson")} in ${before.level} (${Math.round(OPENS_AT * 100)}% of its ${plural(before.lessons, "lesson")}), or when your current level is ${place.level}.`;
      }
    }

    districts.push({
      ...place,
      state: !open ? "locked" : lessons > 0 && done === lessons ? "done" : "open",
      courses: own,
      lessons,
      done,
      opensWhen,
    });
  });

  const focus =
    districts.find((d) => d.state === "open" && d.lessons > 0) ??
    districts.find((d) => d.state === "open") ??
    districts[reached]!;
  return { districts, focus: focus.level };
}

/** "A1, das Dorf (village): open, 3 of 12 lessons", for lists and screen readers. */
export function districtSummary(district: District): string {
  const state =
    district.state === "locked" ? "locked" : district.state === "done" ? "finished" : "open";
  const progress =
    district.lessons > 0
      ? `${district.done} of ${plural(district.lessons, "lesson")}`
      : "no courses yet";
  return `${district.level}, ${district.article} ${district.noun} (${district.english}): ${state}, ${progress}`;
}
