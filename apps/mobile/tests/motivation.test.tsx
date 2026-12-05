import { screen, userEvent } from "@testing-library/react-native";

import { TodayCard } from "@/components/motivation/today-card";
import { appRoute } from "@/lib/app-route";

import { renderWithProviders } from "./render";

const mockPush = jest.fn();
let mockMotivation: unknown;

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
}));
jest.mock("@/lib/queries", () => ({
  useMotivation: () => ({ data: mockMotivation, isPending: false, isError: false }),
}));

const days = [
  "2026-11-29",
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
  "2026-12-05",
];

beforeEach(() => {
  mockPush.mockReset();
  mockMotivation = {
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
    week: days.map((date, i) => ({
      date,
      minutes: i === 2 ? 0 : i === 6 ? 8 : 20,
      goal_minutes: 15,
      goal_met: i !== 2 && i !== 6,
      frozen: i === 2,
    })),
    xp_total: 1234,
    goal_choices: [5, 15, 30, 45, 60],
    new_milestones: [{ code: "first_lesson", title: "First lesson", description: "…" }],
  };
});

describe("TodayCard", () => {
  it("shows today's minutes, the streak, the week and the free freezes", async () => {
    const user = userEvent.setup();
    await renderWithProviders(<TodayCard />);
    expect(screen.getByText("7 minutes to go.")).toBeTruthy();
    expect(screen.getByText("12 XP today, 1,234 in all")).toBeTruthy();
    expect(screen.getByText("5 days in a row. Meet today's goal to make it 6.")).toBeTruthy();
    expect(screen.getByLabelText("Tuesday, December 1: covered by a free freeze")).toBeTruthy();
    expect(screen.getByLabelText("Saturday, December 5: 8 of 15 minutes")).toBeTruthy();
    expect(screen.getByText(/1 of 2 free freezes left this month/)).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Today's practice" })).toBeTruthy();
    expect(screen.getByText("Milestone: First lesson")).toBeTruthy(); // announced as a toast
    await user.press(screen.getByRole("button", { name: "Milestones" }));
    expect(mockPush).toHaveBeenCalledWith("/achievements");
  });
});

describe("appRoute", () => {
  it.each([
    ["/lessons/abc-1", "/lesson/abc-1"],
    ["/exams/papers/p1", "/exams/paper/p1"],
    ["/exams#report", "/exams"],
    ["/tutor/ask?tool=exercises", "/tutor"],
    ["/settings", "/edit-profile"],
    ["/account/billing", "/plan"],
    ["/plans", "/plan"],
    ["/practice?topic=x", "/practice"],
    ["/review", "/review"],
    ["https://example.com/x", null],
    ["//evil.test", null],
    [42, null],
  ])("%s → %s", (href, route) => {
    expect(appRoute(href)).toBe(route);
  });
});
