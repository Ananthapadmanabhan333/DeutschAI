import type { Page, Route } from "@playwright/test";

/**
 * A learner's data, served for the fake API at http://api.e2e.test. Enough for the dashboard,
 * the learning map and the achievements page; any other path answers 404, so a page that
 * needs more shows its error state rather than made-up data.
 */
const today = new Date().toISOString().slice(0, 10);
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const courses = [
  { id: "a1", title: "A1 Erste Schritte", cefr_level: "A1", lessons: 4 },
  { id: "a2", title: "A2 Unterwegs in der Stadt", cefr_level: "A2", lessons: 5 },
  { id: "b1", title: "B1 Kultur und Gesellschaft", cefr_level: "B1", lessons: 6 },
] as const;
const lessonsOf = (id: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${id}-${i + 1}`,
    title: `Lektion ${i + 1}`,
    position: i + 1,
    objective: "",
    estimated_minutes: 10,
  }));
const completed = [...lessonsOf("a1", 4), ...lessonsOf("a2", 2)].map((l) => l.id);

const level = {
  level: 6,
  xp_total: 1340,
  level_floor: 1250,
  next_level_floor: 1800,
  progress: 0.16,
};

export const fixtures: Record<string, unknown> = {
  "/v1/me": {
    user_id: "e2e-learner",
    access: "full",
    status: "active",
    roles: ["learner"],
    permissions: [],
    created_at: "2026-11-01T10:00:00Z",
    profile: {
      display_name: "Anna",
      current_level: "A2",
      target_level: "B1",
      target_exam: null,
      exam_date: null,
      route: null,
      daily_goal_minutes: 15,
      timezone: "UTC",
      explanation_language: "en",
      ui_language: "en",
      updated_at: "2026-11-01T10:00:00Z",
    },
  },
  "/v1/me/motivation": {
    today: { date: today, minutes: 11, goal_minutes: 15, goal_met: false, minutes_left: 4, xp: 40 },
    streak: {
      current: 6,
      longest: 9,
      status: "keep_going",
      freezes_left: 2,
      freezes_per_month: 2,
      frozen_days: [],
    },
    week: Array.from({ length: 7 }, (_, i) => ({
      date: daysAgo(6 - i),
      minutes: i === 6 ? 11 : 20,
      goal_minutes: 15,
      goal_met: i < 6,
      frozen: false,
    })),
    xp_total: 1340,
    level,
    goal_choices: [5, 15, 30, 45, 60],
    new_milestones: [],
  },
  "/v1/progress/lessons": {
    items: completed.map((lesson_id) => ({
      lesson_id,
      status: "completed",
      progress_percent: 100,
      started_at: "2026-11-20T10:00:00Z",
      completed_at: "2026-11-20T10:10:00Z",
      last_activity_at: "2026-11-20T10:10:00Z",
    })),
    next_cursor: null,
  },
  "/v1/courses": {
    items: courses.map(({ id, title, cefr_level }) => ({
      id,
      title,
      cefr_level,
      slug: id,
      description: "",
    })),
    next_cursor: null,
  },
  ...Object.fromEntries(
    courses.map((c) => [
      `/v1/courses/${c.id}`,
      {
        id: c.id,
        slug: c.id,
        title: c.title,
        cefr_level: c.cefr_level,
        description: "",
        modules: [
          { id: `${c.id}-m`, title: "Modul 1", position: 1, lessons: lessonsOf(c.id, c.lessons) },
        ],
      },
    ]),
  ),
  "/v1/review/stats": { total_cards: 120, due_now: 14, reviewed_today: 6 },
  "/v1/exams/plan": { exam_date: null, days_left: null },
  "/v1/insights/recommendations": [],
  "/v1/mistakes/summary": [],
  "/v1/notifications": { items: [], next_cursor: null },
  "/v1/achievements": {
    items: [
      {
        id: "x1",
        code: "first_lesson",
        title: "First lesson",
        description: "You completed your first lesson.",
        status: "active",
        created_at: "2026-11-01T10:00:00Z",
        updated_at: "2026-11-01T10:00:00Z",
      },
    ],
    next_cursor: null,
  },
  "/v1/me/achievements": [],
  "/v1/vocabulary": {
    items: [
      ["Kühlschrank", "der", "fridge", "Kühlschränke", "Die Milch ist im Kühlschrank."],
      ["Tisch", "der", "table", "Tische", null],
      ["Milch", "die", "milk", null, null],
      ["Apfel", "der", "apple", "Äpfel", "Der Apfel ist rot."],
      ["Tasse", "die", "cup", "Tassen", null],
      ["Messer", "das", "knife", "Messer", null],
    ].map(([lemma, article, english, plural, example]) => ({
      id: `word-${lemma}`,
      lemma,
      article,
      plural,
      part_of_speech: "noun",
      cefr_level: "A1",
      translations: { en: english },
      example_de: example,
      example_translations: example ? { en: `(${english})` } : {},
    })),
    next_cursor: null,
  },
  "/v1/review/cards": [],
  "/v1/me/xp": {
    xp_total: 1340,
    xp_today: 40,
    level,
    days: Array.from({ length: 30 }, (_, i) => {
      const xp = i % 3 === 0 ? 60 : 0;
      return { date: daysAgo(29 - i), xp, sources: xp ? { lessons: xp } : {} };
    }),
    rewards: [
      {
        code: "frame_bronze",
        title: "Bronze frame",
        description: "A bronze ring.",
        level: 3,
        unlocked: true,
      },
      {
        code: "frame_silver",
        title: "Silver frame",
        description: "A silver ring.",
        level: 10,
        unlocked: false,
      },
    ],
  },
  "/v1/me/quests": {
    today,
    week_start: daysAgo(new Date().getUTCDay() === 0 ? 6 : new Date().getUTCDay() - 1),
    week_end: today,
    daily: [
      {
        code: "daily_lesson",
        title: "Complete a lesson",
        description: "Finish one lesson today.",
        period: "daily",
        target: 1,
        progress: 0,
        xp: 20,
        completed: false,
      },
    ],
    weekly: [],
  },
  "/v1/me/leaderboard": {
    joined: false,
    alias: null,
    league: null,
    week_start: daysAgo(6),
    week_end: today,
    daily_cap: 300,
    entries: [],
    you: null,
  },
};

/** Answers every call to the fake API; returns the requests seen, for assertions. */
export async function mockApi(page: Page, overrides: Record<string, unknown> = {}) {
  const seen: { method: string; path: string; body: string | null }[] = [];
  const data = { ...fixtures, ...overrides };
  await page.route("http://api.e2e.test/**", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    seen.push({ method: request.method(), path: url.pathname, body: request.postData() });
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: cors() });
    }
    const key = `${request.method() === "GET" ? "" : `${request.method()} `}${url.pathname}`;
    if (key in data) {
      return route.fulfill({ status: 200, headers: cors(), json: data[key] });
    }
    return route.fulfill({
      status: 404,
      headers: cors(),
      json: { error: { code: "not_found", message: "Not in the e2e fixtures" } },
    });
  });
  return seen;
}

function cors(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  };
}
