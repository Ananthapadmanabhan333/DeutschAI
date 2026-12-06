// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import AchievementsPage from "@/app/(app)/achievements/page";
import { ProgressOverview } from "@/components/progress/overview";
import type { LearnerInsights } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

/** UI phase 6: the progress overview and the achievements page's figures and medals. */

const week = [
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
  "2026-12-05",
  "2026-12-06",
].map((date, i) => ({
  date,
  minutes: i * 5,
  goal_minutes: 15,
  goal_met: i * 5 >= 15,
  frozen: false,
}));

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useMe: () => ({ data: { profile: { current_level: "A2" } } }),
  useMotivation: () => ({
    isPending: false,
    isError: false,
    data: {
      today: { goal_minutes: 15 },
      streak: { current: 12 },
      xp_total: 3240,
      week,
    },
  }),
  useLessonProgress: () => ({
    data: { items: [{ status: "completed" }, { status: "completed" }, { status: "in_progress" }] },
  }),
  useAchievementCatalogue: () => ({
    isPending: false,
    data: {
      items: [
        { code: "first_lesson", title: "First lesson", description: "Complete a lesson." },
        { code: "first_mock", title: "First mock", description: "Finish a mock exam." },
      ],
    },
  }),
  useEarnedAchievements: () => ({
    isPending: false,
    data: [{ achievement: { code: "first_lesson" }, awarded_at: "2026-12-01T10:00:00Z" }],
  }),
}));

// The level, quests and leaderboard are covered in gamification.test.tsx; here they load.
vi.mock("@/lib/api/gamification", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/gamification")>()),
  useXp: () => ({ isPending: true }),
  useQuests: () => ({ isPending: true }),
  useLeaderboard: () => ({ isPending: true }),
  useJoinLeaderboard: () => ({ isPending: false }),
  useRenameOnLeaderboard: () => ({ isPending: false }),
  useLeaveLeaderboard: () => ({ isPending: false }),
}));

const insights = {
  activity: { lessons_completed: 6 },
  forecast: { remaining_lessons: 18, target_level: "B1" },
  skills: [
    { key: "listening", title: "Listening", estimate_percent: 72 },
    { key: "writing", title: "Writing", estimate_percent: null },
  ],
} as unknown as LearnerInsights;

describe("ProgressOverview", () => {
  it("shows the level ring from lessons done, skill estimates and this week's minutes", async () => {
    const { container } = render(<ProgressOverview data={insights} />);
    const ring = screen.getByRole("progressbar", { name: "Lessons up to B1" });
    expect(ring).toHaveAttribute("aria-valuetext", "6 of 24 lessons, 25%");
    expect(screen.getByText("72%")).toBeInTheDocument();
    expect(screen.getByText("Not enough answers")).toBeInTheDocument();
    expect(screen.getByText("1.8 hours")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Minutes per day: Mon 0/ })).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("AchievementsPage", () => {
  it("shows streak, milestones, lessons and German level, then earned and coming milestones", async () => {
    const { container } = render(<AchievementsPage />);
    expect(screen.getByText("12-day")).toBeInTheDocument();
    expect(screen.getByText("Milestone")).toBeInTheDocument();
    expect(screen.getByText("German level: Elementary")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Weekly leaderboard" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Earned (1)" })).toBeInTheDocument();
    expect(screen.getByText("First mock")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
