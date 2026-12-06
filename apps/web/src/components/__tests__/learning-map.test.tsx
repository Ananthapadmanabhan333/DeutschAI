// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { SceneProps } from "@/components/three/scene-host";
import type { WorldSceneProps } from "@/components/three/scenes/world-scene";
import { LearningMap } from "@/components/world/learning-map";
import { axeViolations } from "@/test/axe";

/** Animation stage 5: the learning map page, its district list, panel and scene. */
const webgl = vi.hoisted(() => ({ available: false }));
vi.mock("@/components/three/quality", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/three/quality")>()),
  hasWebGL: () => webgl.available,
}));

const scene = vi.hoisted(() => ({ last: null as (SceneProps & WorldSceneProps) | null }));
vi.mock("@/components/three/scenes/world-scene", () => ({
  default: function FakeWorld(props: SceneProps & WorldSceneProps) {
    scene.last = props;
    const { onReady } = props;
    useEffect(() => onReady(), [onReady]);
    return <div data-testid="world" data-view={props.view} />;
  },
}));

const courses = [
  { id: "a1", title: "A1 Erste Schritte", cefr_level: "A1", lessons: 4 },
  { id: "a2", title: "A2 Unterwegs", cefr_level: "A2", lessons: 5 },
  { id: "b1", title: "B1 Kultur", cefr_level: "B1", lessons: 4 },
] as const;
const lessonsOf = (id: string, n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, title: `Lektion ${i + 1}` }));
let completed: string[] = [];

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useMe: () => ({ data: { profile: { current_level: "A1" } }, isPending: false }),
  useCourses: () => ({
    data: { items: courses.map(({ id, title, cefr_level }) => ({ id, title, cefr_level })) },
    isPending: false,
  }),
  useLessonProgress: () => ({
    data: { items: completed.map((lesson_id) => ({ lesson_id, status: "completed" })) },
    isPending: false,
  }),
}));

vi.mock("@/lib/api/course-details", () => ({
  useCourseDetails: () =>
    courses.map((c) => ({
      data: { id: c.id, modules: [{ lessons: lessonsOf(c.id, c.lessons) }] },
      dataUpdatedAt: 1,
    })),
}));

class OnScreen {
  constructor(private callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  disconnect() {}
  unobserve() {}
}

beforeEach(() => {
  localStorage.clear();
  webgl.available = false;
  scene.last = null;
  // All of A1 and four of five A2 lessons: A1 done, A2 open (80% opens B1), B2 and C1 locked.
  completed = [...lessonsOf("a1", 4), ...lessonsOf("a2", 4)].map((l) => l.id);
  vi.stubGlobal("IntersectionObserver", OnScreen);
});

describe("learning map", () => {
  it("lists the districts with their state and opens on the first with work left", async () => {
    const { container } = render(<LearningMap />);
    const list = screen.getByRole("list", { name: "Districts, A1 to C1" });
    const buttons = within(list).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "A1, das Dorf (village): finished, 4 of 4 lessons",
      "A2, die Kleinstadt (small town): open, 4 of 5 lessons",
      "B1, das Kulturviertel (cultural quarter): open, 0 of 4 lessons",
      "B2, das Geschäftsviertel (business district): locked, no courses yet",
      "C1, die Universität (university): locked, no courses yet",
    ]);
    expect(buttons[1]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("heading", { name: "die Kleinstadt" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue: Lektion 5/ })).toHaveAttribute(
      "href",
      "/lessons/a2-5",
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("explains what opens a locked district, and offers no lessons there", async () => {
    const user = userEvent.setup();
    render(<LearningMap />);
    await user.click(screen.getByRole("button", { name: /^B2,/ }));
    expect(screen.getByRole("heading", { name: "das Geschäftsviertel" })).toBeInTheDocument();
    expect(screen.getByText(/Opens after 4 more lessons in B1/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Start:|Continue:/ })).toBeNull();
  });

  it("shows the flat map without WebGL, and the 3D map following the choice with it", async () => {
    const { container, unmount } = render(<LearningMap />);
    expect(container.querySelector("[data-scene-state]")).toHaveAttribute(
      "data-scene-state",
      "fallback",
    );
    expect(container.querySelector("svg circle")).not.toBeNull();
    unmount();

    webgl.available = true;
    const user = userEvent.setup();
    render(<LearningMap />);
    await waitFor(() => expect(screen.getByTestId("world")).toHaveAttribute("data-view", "A2"));
    expect(scene.last?.districts.map((d) => d.state)).toEqual([
      "done",
      "open",
      "open",
      "locked",
      "locked",
    ]);
    // The scene is a working one: it loads under reduced motion too, and can choose.
    expect(scene.last?.reducedMotion).toBe(false);
    await user.click(screen.getByRole("button", { name: "Show the whole map" }));
    expect(screen.getByTestId("world")).toHaveAttribute("data-view", "all");
    act(() => scene.last!.onSelect("C1"));
    expect(screen.getByTestId("world")).toHaveAttribute("data-view", "C1");
    expect(screen.getByRole("button", { name: /^C1,/ })).toHaveAttribute("aria-pressed", "true");
  });
});
