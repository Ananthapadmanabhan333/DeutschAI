// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { lessonParts } from "@/components/learning/lesson-parts";
import { LevelStrip, TodayChecklist } from "@/components/learner/dashboard-cards";
import type { Lesson, Profile } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

/** UI phase 3: the dashboard's level strip and checklist, and the lesson outline's parts. */

const today = new Date().toISOString();

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useLessonProgress: () => ({
    data: {
      items: [
        { lesson_id: "l1", status: "completed", completed_at: today, last_activity_at: today },
      ],
    },
  }),
  useReviewStats: () => ({ data: { total_cards: 40, due_now: 12, reviewed_today: 3 } }),
  useMotivation: () => ({ data: { today: { goal_minutes: 15, goal_met: false } } }),
}));

describe("TodayChecklist", () => {
  it("works each task out from the learner's records and links to it", async () => {
    const { container } = render(<TodayChecklist />);
    const tasks = within(screen.getByRole("list", { name: "Today's tasks" })).getAllByRole("link");
    expect(tasks.map((t) => t.textContent)).toEqual([
      "Complete a lesson(done)",
      "Review 12 words(to do)",
      "Practise 15 minutes(to do)",
    ]);
    expect(tasks[1]).toHaveAttribute("href", "/review");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("LevelStrip", () => {
  it("shows the current level by name and the goal with its exam", () => {
    const profile = {
      current_level: "A2",
      target_level: "B1",
      target_exam: "goethe",
      exam_date: null,
      route: "settlement",
    } as unknown as Profile;
    render(<LevelStrip profile={profile} />);
    expect(screen.getByText("A2: Elementary")).toBeInTheDocument();
    expect(screen.getByText("B1: Goethe-Zertifikat")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Change" })).toHaveAttribute("href", "/settings");
  });
});

describe("lessonParts", () => {
  const block = (id: string, kind: string) =>
    ({ id, kind, position: 0, body: {} }) as unknown as Lesson["contents"][number];

  it("groups runs of blocks into the outline's parts", () => {
    const parts = lessonParts(
      [
        block("a", "text"),
        block("b", "example"),
        block("c", "vocabulary_list"),
        block("d", "text"),
        block("e", "grammar_note"),
        block("f", "exercise"),
      ],
      false,
    );
    expect(parts.map((p) => [p.label, p.blocks.map((b) => b.id).join("")])).toEqual([
      ["Introduction", "ab"],
      ["Words", "c"],
      ["Explanation", "d"],
      ["Grammar", "e"],
      ["Practice", "f"],
    ]);
  });

  it("adds a practice part for exercises no block places", () => {
    const parts = lessonParts([block("a", "text")], true);
    expect(parts.at(-1)).toMatchObject({ label: "Practice", blocks: [], extra: true });
  });
});
