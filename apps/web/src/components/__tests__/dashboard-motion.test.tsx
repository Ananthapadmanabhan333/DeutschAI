// @vitest-environment jsdom
import { render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { flameState, StreakBadges } from "@/components/learner/dashboard-cards";
import { TodayPanel } from "@/components/motivation/today-panel";
import type { Motivation } from "@/lib/api/queries";
import { enterClass, enterDelay } from "@/lib/motion";
import { useSeenCount } from "@/lib/use-seen-count";
import { ProgressRing } from "@deutschai/ui/progress-ring";

/** Animation stage 4: the dashboard's entrance, fills, flame and XP count-up. */
let motivation: Motivation;

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useMotivation: () => ({ data: motivation, isPending: false, isError: false }),
  useMe: () => ({ data: { user_id: "u1" } }),
}));

function streak(status: Motivation["streak"]["status"], current: number): Motivation["streak"] {
  return {
    current,
    longest: 9,
    status,
    freezes_left: 1,
    freezes_per_month: 2,
    frozen_days: [],
  };
}

beforeEach(() => {
  localStorage.clear();
  motivation = {
    today: {
      date: "2026-12-05",
      minutes: 8,
      goal_minutes: 15,
      goal_met: false,
      minutes_left: 7,
      xp: 12,
    },
    streak: streak("done_today", 5),
    week: [],
    xp_total: 1234,
    level: { level: 5, xp_total: 1234, level_floor: 800, next_level_floor: 1250, progress: 0.96 },
    goal_choices: [5, 10, 15, 20, 30],
    new_milestones: [],
  };
});

describe("XP that counts up from the last value seen", () => {
  it("shows the number at once the first time, and remembers it", () => {
    const { result } = renderHook(() => useSeenCount("xp.u1", 1234));
    expect(result.current).toBe(1234);
    expect(localStorage.getItem("deutschai.seen.xp.u1")).toBe("1234");
  });

  it("counts up from the last value this device showed to the new total", async () => {
    localStorage.setItem("deutschai.seen.xp.u1", "1200");
    const { result } = renderHook(() => useSeenCount("xp.u1", 1234));
    expect(result.current).toBe(1200);
    await waitFor(() => expect(result.current).toBe(1234));
    expect(localStorage.getItem("deutschai.seen.xp.u1")).toBe("1234");
  });

  it("never counts down, and keeps each account apart", () => {
    localStorage.setItem("deutschai.seen.xp.u1", "5000");
    expect(renderHook(() => useSeenCount("xp.u1", 1234)).result.current).toBe(1234);
    localStorage.setItem("deutschai.seen.xp.u2", "10");
    expect(renderHook(() => useSeenCount("xp.u1", 1300)).result.current).toBe(1234);
  });
});

describe("streak flame", () => {
  it("is lit once today's goal is met, waiting during a streak, out without one", () => {
    expect(flameState(streak("done_today", 5))).toBe("lit");
    expect(flameState(streak("keep_going", 5))).toBe("waiting");
    expect(flameState(streak("restart", 0))).toBe("out");
    expect(flameState(streak("new", 0))).toBe("out");
  });

  it("flickers only when lit, and only where motion is welcome", () => {
    const { container, unmount } = render(<StreakBadges />);
    const lit = container.querySelector("[data-flame]")!;
    expect(lit).toHaveAttribute("data-flame", "lit");
    expect(lit.getAttribute("class")).toContain("motion-safe:animate-flicker");
    unmount();

    motivation.streak = streak("keep_going", 5);
    const waiting = render(<StreakBadges />).container.querySelector("[data-flame]")!;
    expect(waiting).toHaveAttribute("data-flame", "waiting");
    expect(waiting.getAttribute("class")).not.toContain("animate-flicker");
  });

  it("gives the pills a hover lift and screen readers the final XP", () => {
    localStorage.setItem("deutschai.seen.xp.u1", "1000");
    render(<StreakBadges />);
    const xp = screen.getByRole("link", { name: "1,234 XP" });
    expect(xp).toHaveClass("hover-lift");
    expect(screen.getByRole("link", { name: "5-day streak" })).toHaveClass("hover-lift");
    expect(screen.getByRole("link", { name: "Level 5" })).toHaveAttribute("href", "/achievements");
  });
});

describe("fills", () => {
  it("starts a ring empty: the fill animation runs from its full circumference", () => {
    render(<ProgressRing value={3} max={5} size={96} thickness={8} label="3 of 5 lessons" />);
    const arc = screen.getByRole("progressbar").querySelectorAll("circle")[1]!;
    const circumference = 2 * Math.PI * 44;
    expect(arc.style.getPropertyValue("--ring-empty")).toBe(circumference.toFixed(2));
    expect(arc.getAttribute("class")).toContain("motion-safe:animate-fill-ring");
    expect(Number(arc.getAttribute("stroke-dashoffset"))).toBeCloseTo(circumference * 0.4, 3);
  });

  it("counts today's minutes up from zero while the ring fills", async () => {
    render(<TodayPanel />);
    const ring = screen.getByRole("progressbar", { name: "Today's practice" });
    expect(ring).toHaveAttribute("aria-valuenow", "8");
    expect(ring).toHaveTextContent("0/15");
    await waitFor(() => expect(ring).toHaveTextContent("8/15"));
  });
});

describe("page entrance", () => {
  it("staggers blocks 60 ms apart, at most eight steps, only where motion is welcome", () => {
    expect(enterClass).toBe("motion-safe:animate-enter");
    expect(enterDelay(0)).toEqual({ animationDelay: "0ms" });
    expect(enterDelay(3)).toEqual({ animationDelay: "180ms" });
    expect(enterDelay(20)).toEqual({ animationDelay: "480ms" });
  });
});
