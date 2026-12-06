// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LandingHeroScene } from "@/components/marketing/landing-hero-scene";
import type { SceneProps } from "@/components/three/scene-host";
import { writePreference } from "@/lib/device-preferences";

const webgl = vi.hoisted(() => ({ available: false }));
vi.mock("@/components/three/quality", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/components/three/quality")>()),
  hasWebGL: () => webgl.available,
}));

// The real scene needs WebGL; this stand-in reports its first frame like it does.
const loaded = vi.hoisted(() => ({ count: 0 }));
vi.mock("@/components/three/scenes/landing-scene", () => ({
  default: function FakeScene({ onReady, quality }: SceneProps) {
    useEffect(() => {
      loaded.count++;
      onReady();
    }, [onReady]);
    return <div data-testid="scene" data-quality={quality} />;
  },
}));

/** Animation stage 3: the landing hero shows the photo first and swaps in the town scene. */
function stubMedia(reduce: boolean) {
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

function renderHero() {
  return render(
    <LandingHeroScene className="aspect-[5/6]">
      <div data-testid="photo" />
    </LandingHeroScene>,
  );
}

const host = (container: HTMLElement) => container.querySelector("[data-scene-state]")!;

beforeEach(() => {
  localStorage.clear();
  webgl.available = true;
  loaded.count = 0;
  stubMedia(false);
  vi.stubGlobal("IntersectionObserver", OnScreen);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "connection");
});

describe("landing hero", () => {
  it("keeps the photo, hidden from screen readers, when the browser has no WebGL", () => {
    webgl.available = false;
    const { container } = renderHero();
    expect(screen.getByTestId("photo")).toBeInTheDocument();
    expect(host(container)).toHaveAttribute("data-scene-state", "fallback");
    expect(host(container)).toHaveAttribute("aria-hidden", "true");
    expect(loaded.count).toBe(0);
  });

  it("loads the town scene and fades the photo out after its first frame", async () => {
    const { container } = renderHero();
    await waitFor(() => expect(host(container)).toHaveAttribute("data-scene-state", "ready"));
    expect(screen.getByTestId("scene")).toBeInTheDocument();
    expect(loaded.count).toBe(1);
  });

  it("stays a photo for learners who prefer reduced motion", () => {
    stubMedia(true);
    const { container } = renderHero();
    expect(host(container)).toHaveAttribute("data-scene-state", "fallback");
    expect(loaded.count).toBe(0);
  });

  it("stays a photo when the browser asks to save data", () => {
    Object.defineProperty(navigator, "connection", {
      value: { saveData: true },
      configurable: true,
    });
    const { container } = renderHero();
    expect(host(container)).toHaveAttribute("data-scene-state", "fallback");
    expect(loaded.count).toBe(0);
  });

  it("stays a photo when 3D is turned off in Settings, and uses the chosen level", async () => {
    writePreference("sceneQuality", "off");
    const off = renderHero();
    expect(host(off.container)).toHaveAttribute("data-scene-state", "fallback");
    off.unmount();

    writePreference("sceneQuality", "low");
    renderHero();
    expect(await screen.findByTestId("scene")).toHaveAttribute("data-quality", "low");
  });
});
