import type { CefrLevel } from "@/lib/api/queries";
import { courseLevels } from "@/lib/levels";

/**
 * The learning map (animation stage 5): one district per CEFR level from A1 to C1, worked out
 * from the learner's real course progress. Pure, so the page, the 3D scene and the tests all
 * read the same answer. Nothing here is a reward: it only arranges courses the learner can
 * already open in the catalogue.
 */

/** The share of a level's lessons that opens the next district. */
export const OPENS_AT = 0.8;

export type DistrictState = "done" | "open" | "locked";

export interface DistrictHotspot {
  id: string;
  nameDe: string;
  nameEn: string;
  activity: string;
  href: string;
  /** Local [x, y, z] offset relative to the district's centre in the 3D world. */
  offset: [number, number, number];
}

export interface DistrictPlace {
  level: CefrLevel;
  article: "der" | "die" | "das";
  noun: string;
  english: string;
  /** What the district looks like, in one phrase, for the list and screen readers. */
  scene: string;
  /** Interactive learning locations inside this district, wired to real activities. */
  hotspots: readonly DistrictHotspot[];
}

/** The five districts in order, A1 nearest. */
export const districtPlaces: readonly DistrictPlace[] = [
  {
    level: "A1",
    article: "das",
    noun: "Dorf",
    english: "village",
    scene: "half-timbered houses around a church",
    hotspots: [
      {
        id: "a1-cafe",
        nameDe: "das Dorfcafé (3D)",
        nameEn: "Playable Café Simulator",
        activity: "Enter 3D café, order coffee & converse with AI waiter",
        href: "/world/cafe",
        offset: [-2.8, 2.7, 2.2],
      },
      {
        id: "a1-market",
        nameDe: "der Supermarkt (3D)",
        nameEn: "Playable Biomarkt 3D",
        activity: "Inspect groceries & shop in German with AI cashier",
        href: "/world/supermarket",
        offset: [2.6, 2.9, -1.6],
      },
    ],
  },
  {
    level: "A2",
    article: "die",
    noun: "Kleinstadt",
    english: "small town",
    scene: "a main street and the Bahnhof",
    hotspots: [
      {
        id: "a2-bahnhof",
        nameDe: "der Bahnhof (3D)",
        nameEn: "Playable Railway Station",
        activity: "Open train doors, check departures & buy tickets live",
        href: "/world/station",
        offset: [0, 3.6, -4.4],
      },
      {
        id: "a2-restaurant",
        nameDe: "das Restaurant (3D)",
        nameEn: "Restaurant Word Room",
        activity: "Explore dining nouns & add words to SM-2 reviews",
        href: "/vocabulary/rooms?room=restaurant",
        offset: [3.2, 2.6, 1.8],
      },
    ],
  },
  {
    level: "B1",
    article: "das",
    noun: "Kulturviertel",
    english: "cultural quarter",
    scene: "a museum with columns on a square",
    hotspots: [
      {
        id: "b1-square",
        nameDe: "der Stadtplatz (3D)",
        nameEn: "City Square Word Room",
        activity: "Explore pharmacy, café & market in 3D",
        href: "/vocabulary/rooms?room=city",
        offset: [0, 3.5, -1.4],
      },
      {
        id: "b1-speaking",
        nameDe: "das Sprachstudio",
        nameEn: "Speaking Lab",
        activity: "Record German & get pronunciation clarity",
        href: "/speaking",
        offset: [-3.4, 2.8, 1.8],
      },
    ],
  },
  {
    level: "B2",
    article: "das",
    noun: "Geschäftsviertel",
    english: "business district",
    scene: "office towers beside old townhouses",
    hotspots: [
      {
        id: "b2-office",
        nameDe: "das Büro (3D)",
        nameEn: "Playable Interview Room",
        activity: "Enter Berlin office & practise a live German interview",
        href: "/world/office",
        offset: [1.4, 5.2, -2.0],
      },
      {
        id: "b2-writing",
        nameDe: "die Schreibwerkstatt",
        nameEn: "Writing Studio",
        activity: "Write formal texts scored on exam rubrics",
        href: "/writing",
        offset: [-2.4, 3.6, 2.2],
      },
    ],
  },
  {
    level: "C1",
    article: "die",
    noun: "Universität",
    english: "university",
    scene: "a university hall with a clock tower on the hill",
    hotspots: [
      {
        id: "c1-hall",
        nameDe: "der Hörsaal (3D)",
        nameEn: "Playable Lecture Hall",
        activity: "Enter 3D Hörsaal & discuss academic topics with Prof. Becker",
        href: "/world/university",
        offset: [-2.6, 3.4, 1.2],
      },
      {
        id: "c1-exams",
        nameDe: "das Prüfungszentrum",
        nameEn: "Exam Centre",
        activity: "Timed Goethe, telc, TestDaF & ÖSD mocks",
        href: "/exams",
        offset: [2.6, 3.4, 1.0],
      },
    ],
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
  focus: CefrLevel;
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
    currentLevel === "C2" ? courseLevels.length - 1 : courseLevels.indexOf(currentLevel ?? "A1");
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

/** "das Dorf (village), A1: open, 3 of 12 lessons", for lists and screen readers. */
export function districtSummary(district: District): string {
  const state =
    district.state === "locked" ? "locked" : district.state === "done" ? "finished" : "open";
  const progress =
    district.lessons > 0
      ? `${district.done} of ${plural(district.lessons, "lesson")}`
      : "no courses yet";
  return `${district.level}, ${district.article} ${district.noun} (${district.english}): ${state}, ${progress}`;
}
