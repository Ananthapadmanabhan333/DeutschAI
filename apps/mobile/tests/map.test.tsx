import { screen, userEvent } from "@testing-library/react-native";

import MapScreen from "@/app/map";
import { distancesAlong, mapPath, reachedLength, stops } from "@/lib/map-path";

import { renderWithProviders } from "./render";

/** Animation stage 9: the 2D learning map, with the same unlock rule as the web map. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn(), replace: jest.fn() }),
}));

const lessons = (id: string, count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `${id}-${i + 1}`, title: `Lektion ${i + 1}` }));

const mockCourses = [
  { id: "a1", title: "Erste Schritte", cefr_level: "A1" },
  { id: "a2", title: "Alltag in der Stadt", cefr_level: "A2" },
];
const mockDetails: Record<string, unknown> = {
  a1: { modules: [{ lessons: lessons("a1", 10) }] },
  a2: { modules: [{ lessons: lessons("a2", 6) }] },
};
let mockCompleted: string[] = [];

jest.mock("@/lib/queries", () => ({
  useMe: () => ({ data: { profile: { current_level: "A1" } } }),
  useCourses: () => ({
    data: { items: mockCourses },
    isRefetching: false,
    isFetching: false,
    refetch: jest.fn(),
  }),
  useCourseDetails: (ids: string[]) =>
    ids.map((id) => ({ data: mockDetails[id], dataUpdatedAt: 1 })),
  useLessonProgress: () => ({
    data: { items: mockCompleted.map((lesson_id) => ({ lesson_id, status: "completed" })) },
    isFetching: false,
    refetch: jest.fn(),
  }),
}));

const levels = ["A1", "A2", "B1", "B2", "C1"] as const;

describe("map path", () => {
  it("runs through the five stops in order", () => {
    expect(mapPath(levels)).toBe("M60 250 L150 190 L250 205 L330 130 L235 70");
  });

  it("draws gold up to the furthest open district", () => {
    const along = distancesAlong(levels);
    const at = (open: number) =>
      levels.map((level, i) => ({
        level,
        state: i < open ? ("open" as const) : ("locked" as const),
      }));
    expect(reachedLength(at(1))).toBe(0);
    expect(reachedLength(at(2))).toBeCloseTo(Math.hypot(90, 60));
    expect(reachedLength(at(5))).toBe(along[4]);
    expect(stops.C1).toEqual([235, 70]);
  });
});

describe("MapScreen", () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockCompleted = [];
  });

  it("lists the five districts with their state and starts on the first with work left", async () => {
    mockCompleted = lessons("a1", 3).map((l) => l.id);
    await renderWithProviders(<MapScreen />);

    for (const label of [
      "A1, das Dorf (village): open, 3 of 10 lessons",
      "A2, die Kleinstadt (small town): locked, 0 of 6 lessons",
      "B1, das Kulturviertel (cultural quarter): locked, no courses yet",
      "B2, das Geschäftsviertel (business district): locked, no courses yet",
      "C1, die Universität (university): locked, no courses yet",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }
    expect(
      screen.getByRole("button", { name: "A1, das Dorf (village): open, 3 of 10 lessons" }),
    ).toBeSelected();
    expect(screen.getByText("3 of 10 lessons completed")).toBeTruthy();
  });

  it("opens the next lesson of a course in the chosen district", async () => {
    mockCompleted = lessons("a1", 3).map((l) => l.id);
    const user = userEvent.setup();
    await renderWithProviders(<MapScreen />);
    await user.press(screen.getByRole("button", { name: "Continue: Lektion 4" }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/lesson/[id]", params: { id: "a1-4" } });
  });

  it("says what opens a locked district and offers none of its lessons", async () => {
    mockCompleted = lessons("a1", 7).map((l) => l.id);
    const user = userEvent.setup();
    await renderWithProviders(<MapScreen />);
    await user.press(
      screen.getByRole("button", {
        name: "A2, die Kleinstadt (small town): locked, 0 of 6 lessons",
      }),
    );
    expect(
      screen.getByText(
        "Opens after 1 more lesson in A1 (80% of its 10 lessons), or when your current level is A2.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Alltag in der Stadt")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Start: / })).toBeNull();
  });

  it("opens A2 once 80% of A1 is done", async () => {
    mockCompleted = lessons("a1", 8).map((l) => l.id);
    const user = userEvent.setup();
    await renderWithProviders(<MapScreen />);
    const a2 = screen.getByRole("button", {
      name: "A2, die Kleinstadt (small town): open, 0 of 6 lessons",
    });
    await user.press(a2);
    expect(screen.getByRole("button", { name: "Start: Lektion 1" })).toBeTruthy();
  });
});
