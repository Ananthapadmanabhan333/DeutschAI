// @vitest-environment jsdom
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MotionSoundSettings } from "@/components/account/motion-sound-settings";
import { SceneHost, type SceneProps } from "@/components/three/scene-host";
import { readPreference, writePreference } from "@/lib/device-preferences";
import { playCue, resetFeedbackForTests } from "@/lib/feedback";
import { useCountUp } from "@/lib/use-count-up";
import { axeViolations } from "@/test/axe";

const webgl = vi.hoisted(() => ({ available: false }));
vi.mock("@/components/three/quality", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/three/quality")>()),
  hasWebGL: () => webgl.available,
}));

/** Animation stage 2: count-up, device preferences, sound and the 3D host's fallbacks. */
function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce && query.includes("reduce"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

/** An IntersectionObserver that reports the element on screen as soon as it is observed. */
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
  stubReducedMotion(false);
  vi.stubGlobal("IntersectionObserver", OnScreen);
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetFeedbackForTests();
});

describe("useCountUp", () => {
  it("shows the value at once on first render, then counts to a new one", () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.push(callback);
      return frames.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const { result, rerender } = renderHook(({ target }) => useCountUp(target, { duration: 1 }), {
      initialProps: { target: 100 },
    });
    expect(result.current).toBe(100);

    rerender({ target: 200 });
    // The count is timed from its first frame, whatever that frame's timestamp.
    act(() => frames.shift()!(5000));
    expect(result.current).toBe(100);
    act(() => frames.shift()!(5500));
    expect(result.current).toBeGreaterThan(100);
    expect(result.current).toBeLessThan(200);
    act(() => frames.shift()!(6000));
    expect(result.current).toBe(200);
  });

  it("jumps straight to the value when the learner prefers reduced motion", () => {
    stubReducedMotion(true);
    const { result, rerender } = renderHook(({ target }) => useCountUp(target), {
      initialProps: { target: 10 },
    });
    rerender({ target: 90 });
    expect(result.current).toBe(90);
  });
});

describe("device preferences", () => {
  it("falls back to the defaults for missing or unknown values", () => {
    expect(readPreference("sound")).toBe("off");
    expect(readPreference("sceneQuality")).toBe("auto");
    localStorage.setItem("deutschai.sceneQuality", "ultra");
    expect(readPreference("sceneQuality")).toBe("auto");
    writePreference("sceneQuality", "low");
    expect(readPreference("sceneQuality")).toBe("low");
  });
});

describe("sound feedback", () => {
  function fakeAudio() {
    const oscillators: { frequency: { value: number } }[] = [];
    const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
    class FakeAudioContext {
      state = "running";
      currentTime = 0;
      destination = {};
      createOscillator() {
        const oscillator = {
          type: "",
          frequency: { value: 0 },
          connect: (node: unknown) => node,
          start: vi.fn(),
          stop: vi.fn(),
        };
        oscillators.push(oscillator);
        return oscillator;
      }
      createGain() {
        return { gain: param(), connect: (node: unknown) => node };
      }
      resume() {
        return Promise.resolve();
      }
    }
    vi.stubGlobal("AudioContext", FakeAudioContext);
    return oscillators;
  }

  it("stays silent until the learner turns sound on", () => {
    const oscillators = fakeAudio();
    expect(playCue("correct")).toBe(false);
    expect(oscillators).toHaveLength(0);
  });

  it("plays a short tone sequence once sound is on", () => {
    const oscillators = fakeAudio();
    writePreference("sound", "on");
    expect(playCue("levelUp")).toBe(true);
    expect(oscillators.map((o) => Math.round(o.frequency.value))).toEqual([523, 659, 784, 1047]);
  });
});

describe("SceneHost", () => {
  const ReadyScene = ({ onReady }: SceneProps) => {
    useEffect(onReady, [onReady]);
    return <canvas data-testid="scene" />;
  };
  const loadReady = () => Promise.resolve({ default: ReadyScene });
  const BrokenScene = (): never => {
    throw new Error("shader failed");
  };
  const loadBroken = () => Promise.resolve({ default: BrokenScene });

  it("keeps the picture when the browser has no WebGL", async () => {
    const { container } = render(
      <SceneHost load={loadReady} fallback={<p>Picture</p>} label="A German town at dusk" />,
    );
    expect(screen.getByRole("img", { name: "A German town at dusk" })).toBeInTheDocument();
    expect(screen.getByText("Picture")).toBeInTheDocument();
    await act(async () => {});
    expect(container.firstElementChild).toHaveAttribute("data-scene-state", "fallback");
    expect(screen.queryByTestId("scene")).toBeNull();
  });

  it("loads the scene near the viewport and fades the picture out when it is drawn", async () => {
    webgl.available = true;
    const { container } = render(<SceneHost load={loadReady} fallback={<p>Picture</p>} />);
    await waitFor(() =>
      expect(container.firstElementChild).toHaveAttribute("data-scene-state", "ready"),
    );
    expect(screen.getByTestId("scene")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the picture when the learner turned 3D off", async () => {
    webgl.available = true;
    writePreference("sceneQuality", "off");
    const { container } = render(<SceneHost load={loadReady} fallback={<p>Picture</p>} />);
    await act(async () => {});
    expect(container.firstElementChild).toHaveAttribute("data-scene-state", "fallback");
  });

  it("keeps decorative scenes as pictures under reduced motion, but loads ones people use", async () => {
    webgl.available = true;
    stubReducedMotion(true);
    const decorative = render(<SceneHost load={loadReady} fallback={<p>Picture</p>} />);
    await act(async () => {});
    expect(decorative.container.firstElementChild).toHaveAttribute("data-scene-state", "fallback");
    decorative.unmount();

    const used = render(
      <SceneHost load={loadReady} fallback={<p>Picture</p>} decorative={false} />,
    );
    await waitFor(() =>
      expect(used.container.firstElementChild).toHaveAttribute("data-scene-state", "ready"),
    );
  });

  it("goes back to the picture when the scene fails", async () => {
    webgl.available = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(<SceneHost load={loadBroken} fallback={<p>Picture</p>} />);
    await waitFor(() =>
      expect(container.firstElementChild).toHaveAttribute("data-scene-state", "failed"),
    );
    expect(screen.getByText("Picture")).toBeVisible();
  });
});

describe("Motion and sound settings", () => {
  it("saves both choices on this device and is accessible", async () => {
    const user = userEvent.setup();
    const { container } = render(<MotionSoundSettings />);
    expect(screen.getByRole("radiogroup", { name: "3D scenes" })).toBeInTheDocument();
    await user.click(screen.getByLabelText(/^Light/));
    expect(readPreference("sceneQuality")).toBe("low");
    await user.click(screen.getByLabelText(/^On/));
    expect(readPreference("sound")).toBe("on");
    expect(await axeViolations(container)).toEqual([]);
  });
});
