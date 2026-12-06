// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ReminderSettingsForm } from "@/components/motivation/reminder-settings";
import { TodayPanel } from "@/components/motivation/today-panel";
import type { Motivation, ReminderSettings } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const toastSuccess = vi.fn();
const saveReminders = vi.fn();
let motivation: Motivation;

vi.mock("sonner", () => ({
  toast: { success: (...a: unknown[]) => toastSuccess(...a), error: vi.fn() },
}));
vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useMotivation: () => ({ data: motivation, isPending: false, isError: false }),
  useReminderSettings: () => ({
    data: {
      frequency: "daily",
      remind_at: "19:00",
      quiet_from: "22:00",
      quiet_until: "07:00",
      weekly_summary: true,
    } satisfies ReminderSettings,
    isPending: false,
    isError: false,
  }),
  useSaveReminderSettings: () => ({ mutate: saveReminders, isPending: false }),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

function week(): Motivation["week"] {
  const days = [
    "2026-11-29",
    "2026-11-30",
    "2026-12-01",
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
    "2026-12-05",
  ];
  return days.map((date, i) => ({
    date,
    minutes: i === 2 ? 0 : i === 6 ? 8 : 20,
    goal_minutes: 15,
    goal_met: i !== 2 && i !== 6,
    frozen: i === 2,
  }));
}

beforeEach(() => {
  toastSuccess.mockReset();
  saveReminders.mockReset();
  motivation = {
    today: {
      date: "2026-12-05",
      minutes: 8,
      goal_minutes: 15,
      goal_met: false,
      minutes_left: 7,
      xp: 12,
    },
    streak: {
      current: 5,
      longest: 9,
      status: "keep_going",
      freezes_left: 1,
      freezes_per_month: 2,
      frozen_days: ["2026-12-01"],
    },
    week: week(),
    xp_total: 1234,
    level: { level: 5, xp_total: 1234, level_floor: 800, next_level_floor: 1250, progress: 0.96 },
    goal_choices: [5, 15, 30, 45, 60],
    new_milestones: [],
  };
});

describe("TodayPanel", () => {
  it("shows today's minutes against the goal, the streak and the week", async () => {
    const { container } = withQuery(<TodayPanel />);
    const bar = screen.getByRole("progressbar", { name: "Today's practice" });
    expect(bar).toHaveAttribute("aria-valuenow", "8");
    expect(bar).toHaveAttribute("aria-valuetext", "8 of 15 minutes");
    expect(screen.getByText(/7 minutes to go/)).toBeInTheDocument();
    expect(screen.getByText(/12 XP today, 1,234 in all/)).toBeInTheDocument();
    expect(
      screen.getByText("5 days in a row. Meet today's goal to make it 6."),
    ).toBeInTheDocument();
    const days = within(screen.getByRole("list", { name: "The last seven days" })).getAllByRole(
      "listitem",
    );
    expect(days).toHaveLength(7);
    expect(days[2]).toHaveAccessibleName("Tuesday, December 1: covered by a free freeze");
    expect(days[6]).toHaveAccessibleName("Saturday, December 5: 8 of 15 minutes");
    expect(screen.getByText(/1 of 2 free freezes left this month/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("announces new milestones once", () => {
    motivation.new_milestones = [
      {
        code: "first_lesson",
        title: "First lesson",
        description: "You completed your first lesson.",
      },
    ];
    withQuery(<TodayPanel />);
    expect(toastSuccess).toHaveBeenCalledWith("Milestone: First lesson", {
      description: "You completed your first lesson.",
    });
  });
});

describe("ReminderSettingsForm", () => {
  it("saves how often and when, and disables times when reminders are off", async () => {
    const user = userEvent.setup();
    const { container } = withQuery(<ReminderSettingsForm />);
    await user.click(screen.getByLabelText(/Fewer/));
    const from = screen.getByLabelText("Remind me from");
    await user.clear(from);
    await user.type(from, "08:30");
    await user.click(screen.getByLabelText("Weekly summary on Mondays"));
    await user.click(screen.getByRole("button", { name: "Save reminder settings" }));
    expect(saveReminders).toHaveBeenCalledWith(
      {
        frequency: "fewer",
        remind_at: "08:30",
        quiet_from: "22:00",
        quiet_until: "07:00",
        weekly_summary: false,
      },
      expect.anything(),
    );
    await user.click(screen.getByLabelText(/^Off/));
    expect(screen.getByLabelText("Quiet from")).toBeDisabled();
    // The weekly summary is its own choice: it stays available with reminders off.
    expect(screen.getByLabelText("Weekly summary on Mondays")).toBeEnabled();
    expect(await axeViolations(container)).toEqual([]);
  });
});
