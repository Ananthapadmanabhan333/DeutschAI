// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LeaderboardCard } from "@/components/gamification/leaderboard-card";
import { frameFor, LevelCard } from "@/components/gamification/level-card";
import { QuestBoard } from "@/components/gamification/quest-board";
import { sourceTotals, XpHistory } from "@/components/gamification/xp-history";
import type { Leaderboard, Quests, XpSummary } from "@/lib/api/gamification";
import { axeViolations } from "@/test/axe";

/** Animation stage 6: level, rewards, quests, XP history and the opt-in leaderboard. */
const mutations = vi.hoisted(() => ({ join: vi.fn(), rename: vi.fn(), leave: vi.fn() }));
let board: Leaderboard;

vi.mock("@/lib/api/gamification", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/gamification")>()),
  useLeaderboard: () => ({ data: board, isPending: false, isError: false }),
  useJoinLeaderboard: () => ({ mutate: mutations.join, isPending: false, error: null }),
  useRenameOnLeaderboard: () => ({ mutate: mutations.rename, isPending: false, error: null }),
  useLeaveLeaderboard: () => ({ mutate: mutations.leave, isPending: false, error: null }),
}));

function days(
  values: number[],
  sources: (xp: number) => Record<string, number> = (xp) => ({ lessons: xp }),
) {
  const start = Date.UTC(2026, 10, 7);
  return values.map((xp, i) => ({
    date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
    xp,
    sources: xp ? sources(xp) : {},
  }));
}

function xpSummary(total: number, level: number, unlockedUpTo: number): XpSummary {
  const rewards = [
    ["frame_bronze", "Bronze frame", 3],
    ["theme_dusk", "Dusk map", 5],
    ["frame_silver", "Silver frame", 10],
  ] as const;
  return {
    xp_total: total,
    xp_today: 40,
    level: {
      level,
      xp_total: total,
      level_floor: 800,
      next_level_floor: 1250,
      progress: (total - 800) / 450,
    },
    days: days(Array.from({ length: 30 }, (_, i) => (i % 3 === 0 ? 30 : 0))),
    rewards: rewards.map(([code, title, lvl]) => ({
      code,
      title,
      description: `${title} description`,
      level: lvl,
      unlocked: lvl <= unlockedUpTo,
    })),
  };
}

beforeEach(() => {
  localStorage.clear();
  Object.values(mutations).forEach((m) => m.mockReset());
  board = {
    joined: false,
    alias: null,
    league: null,
    week_start: "2026-11-30",
    week_end: "2026-12-06",
    daily_cap: 300,
    entries: [],
    you: null,
  };
});

describe("level card", () => {
  it("shows the level, the XP to the next one and the rewards by level", async () => {
    const { container } = render(<LevelCard xp={xpSummary(1000, 5, 5)} account="u1" />);
    const ring = screen.getByRole("progressbar", { name: "Level 5" });
    expect(ring).toHaveAttribute("aria-valuetext", "200 of 450 XP through level 5");
    expect(screen.getByText(/250 XP to level 6\. 40 earned today\./)).toBeInTheDocument();
    const rewards = within(screen.getByRole("list", { name: "Rewards by level" })).getAllByRole(
      "listitem",
    );
    expect(rewards[0]).toHaveTextContent("Bronze frame description");
    expect(rewards[2]).toHaveTextContent("Unlocks at level 10");
    expect(screen.queryByRole("status")).toBeNull(); // first visit: no celebration
    expect(await axeViolations(container)).toEqual([]);
  });

  it("celebrates once when the level rose since the last visit", () => {
    localStorage.setItem("deutschai.seen.level.u1", "4");
    const { unmount } = render(<LevelCard xp={xpSummary(1000, 5, 5)} account="u1" />);
    expect(screen.getByRole("status")).toHaveTextContent("You reached level 5");
    unmount();
    render(<LevelCard xp={xpSummary(1000, 5, 5)} account="u1" />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("frames the badge with the best frame unlocked", () => {
    expect(frameFor(xpSummary(0, 1, 1).rewards)).toBeNull();
    expect(frameFor(xpSummary(0, 5, 5).rewards)).toBe("frame_bronze");
    expect(frameFor(xpSummary(0, 10, 10).rewards)).toBe("frame_silver");
  });
});

describe("quests", () => {
  const quests: Quests = {
    today: "2026-12-06",
    week_start: "2026-11-30",
    week_end: "2026-12-06",
    daily: [
      {
        code: "daily_lesson",
        title: "Complete a lesson",
        description: "Finish one lesson today.",
        period: "daily",
        target: 1,
        progress: 1,
        xp: 20,
        completed: true,
      },
      {
        code: "daily_reviews",
        title: "Review 30 words",
        description: "Review 30 vocabulary cards today.",
        period: "daily",
        target: 30,
        progress: 12,
        xp: 15,
        completed: false,
      },
    ],
    weekly: [
      {
        code: "weekly_lessons",
        title: "Complete 5 lessons",
        description: "Finish five lessons this week.",
        period: "weekly",
        target: 5,
        progress: 3,
        xp: 50,
        completed: false,
      },
    ],
  };

  it("shows each quest's progress, bonus and whether it is done", async () => {
    const { container } = render(<QuestBoard quests={quests} />);
    expect(screen.getByText(/1 of 2 done\. New ones tomorrow\./)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Review 30 words" })).toHaveAttribute(
      "aria-valuetext",
      "12 of 30",
    );
    expect(screen.getByRole("progressbar", { name: "Complete 5 lessons" })).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    const today = within(screen.getByRole("list", { name: "Today's quests" })).getAllByRole(
      "listitem",
    );
    expect(today[0]).toHaveTextContent("+20 XP");
    expect(today[0]).toHaveTextContent("(done)");
    expect(today[1]).toHaveTextContent("(to do)");
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("XP history", () => {
  it("sums the month and names the best day and where the XP came from", async () => {
    const history = days(
      [...Array.from({ length: 28 }, () => 0), 120, 40],
      (xp): Record<string, number> => (xp > 100 ? { writing: 90, quests: 30 } : { lessons: 40 }),
    );
    const { container } = render(<XpHistory days={history} />);
    expect(screen.getByText("160 XP on 2 days. Best day: Dec 5, 120 XP.")).toBeInTheDocument();
    expect(sourceTotals(history)).toEqual([
      { source: "writing", xp: 90 },
      { source: "lessons", xp: 40 },
      { source: "quests", xp: 30 },
    ]);
    const kinds = within(
      screen.getByRole("list", { name: "XP by kind of work, last 30 days" }),
    ).getAllByRole("listitem");
    expect(kinds.map((k) => k.textContent)).toEqual([
      "Writing90 XP",
      "Lessons and tests40 XP",
      "Quest bonuses30 XP",
    ]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("says how to start when there is no XP yet", () => {
    render(<XpHistory days={days(Array.from({ length: 30 }, () => 0))} />);
    expect(screen.getByText(/No XP in the last 30 days yet/)).toBeInTheDocument();
  });
});

describe("leaderboard", () => {
  it("explains what joining means and joins only when asked", async () => {
    const user = userEvent.setup();
    const { container } = render(<LeaderboardCard />);
    expect(screen.getByText(/It's off unless you join/)).toBeInTheDocument();
    expect(screen.getByText(/never your own/)).toBeInTheDocument();
    expect(mutations.join).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Join the weekly leaderboard" }));
    expect(mutations.join).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows the league by pseudonym, your row outside the top, a new name and leaving", async () => {
    board = {
      ...board,
      joined: true,
      alias: "Mutige Eule 27",
      league: "B1",
      entries: [
        { rank: 1, alias: "Fleißiger Fuchs 12", xp: 820, you: false },
        { rank: 2, alias: "Kluges Reh 5", xp: 610, you: false },
      ],
      you: { rank: 23, alias: "Mutige Eule 27", xp: 90, you: true },
    };
    const user = userEvent.setup();
    const { container } = render(<LeaderboardCard />);
    expect(screen.getByText(/B1 league/)).toBeInTheDocument();
    expect(screen.getByText(/in place 23 with 90 XP this week/)).toBeInTheDocument();
    const rows = within(screen.getByRole("list", { name: "B1 league this week" })).getAllByRole(
      "listitem",
    );
    expect(rows).toHaveLength(3);
    expect(rows[2]).toHaveTextContent("23Mutige Eule 27 (you)90 XP");
    await user.click(screen.getByRole("button", { name: "New name" }));
    await user.click(screen.getByRole("button", { name: "Leave the leaderboard" }));
    expect(mutations.rename).toHaveBeenCalledTimes(1);
    expect(mutations.leave).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });
});
