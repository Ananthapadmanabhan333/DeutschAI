import { expect, test, type Page } from "@playwright/test";

import { mockApi } from "./fixtures";

/**
 * Animation stage 11: the programme's promises checked in a real browser. Reduced motion
 * stops movement and keeps decorative 3D away; 3D falls back to its picture; the working
 * scenes are usable from the keyboard; leaving a scene gives its WebGL context back.
 */

async function sceneState(page: Page) {
  return page.locator("[data-scene-state]").first().getAttribute("data-scene-state");
}

test.describe("landing hero", () => {
  test("loads the 3D town after the photo when motion is welcome", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-scene-state]").first()).toHaveAttribute(
      "data-scene-state",
      /loading|ready/,
    );
    await expect(page.locator("[data-scene-state]").first()).toHaveAttribute(
      "data-scene-state",
      "ready",
      { timeout: 60_000 },
    );
    await expect(page.locator("canvas")).toHaveCount(1);
  });

  test("keeps the photo and never fetches three.js under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const scripts: string[] = [];
    page.on("request", (r) => r.resourceType() === "script" && scripts.push(r.url()));
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    expect(await sceneState(page)).toBe("fallback");
    await expect(page.locator("canvas")).toHaveCount(0);
    expect(scripts.some((url) => /landing-scene/.test(url))).toBe(false);
  });
});

test.describe("dashboard", () => {
  test("arrives in one stagger, and stands still under reduced motion", async ({ page }) => {
    await mockApi(page);
    await page.goto("/dashboard");
    const blocks = page.locator('[class*="animate-enter"]');
    await expect(blocks.first()).toBeVisible();
    expect(await blocks.first().evaluate((el) => getComputedStyle(el).animationName)).toBe("enter");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(blocks.first()).toBeVisible();
    const names = await blocks.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).animationName),
    );
    expect(new Set(names)).toEqual(new Set(["none"]));
    // Nothing waits behind an entrance delay: every block is fully shown at once.
    const opacities = await blocks.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).opacity),
    );
    expect(new Set(opacities)).toEqual(new Set(["1"]));
  });

  test("reaches the streak, XP and level from the keyboard", async ({ page }) => {
    await mockApi(page);
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Level 6" })).toBeVisible();
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await page.evaluate(
        () => document.activeElement?.textContent?.includes("Level 6") ?? false,
      );
    }
    expect(reached).toBe(true);
  });
});

test.describe("learning map", () => {
  test("is usable from the keyboard, and the 3D map follows the choice", async ({ page }) => {
    await mockApi(page);
    await page.goto("/courses/map");
    const list = page.getByRole("list", { name: "Districts, A1 to C1" });
    await expect(list).toBeVisible();
    const b1 = list.getByRole("button", { name: /^B1,/ });
    await b1.focus();
    await page.keyboard.press("Enter");
    await expect(b1).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "das Kulturviertel" })).toBeVisible();
    await expect(page.locator("[data-scene-state]")).toHaveAttribute("data-scene-state", "ready", {
      timeout: 60_000,
    });
  });

  test("shows the flat map with 3D turned off", async ({ page }) => {
    await mockApi(page);
    await page.addInitScript(() => localStorage.setItem("deutschai.sceneQuality", "off"));
    await page.goto("/courses/map");
    await expect(page.getByRole("list", { name: "Districts, A1 to C1" })).toBeVisible();
    expect(await sceneState(page)).toBe("fallback");
    await expect(page.locator("[data-scene-state] svg")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("still loads under reduced motion, because people use it to get somewhere", async ({
    page,
  }) => {
    await mockApi(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/courses/map");
    await expect(page.locator("[data-scene-state]")).toHaveAttribute("data-scene-state", "ready", {
      timeout: 60_000,
    });
  });

  test("gives its WebGL context back when left, visit after visit", async ({ page }) => {
    await mockApi(page);
    await page.addInitScript(() => {
      // Count live WebGL contexts the page creates and loses.
      const w = window as unknown as { __gl: { made: number; lost: number } };
      w.__gl = { made: 0, lost: 0 };
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        type: string,
        ...rest: unknown[]
      ) {
        const context = (original as (...a: unknown[]) => unknown).call(this, type, ...rest);
        if (
          context &&
          /webgl/.test(type) &&
          !(this as unknown as { __counted?: boolean }).__counted
        ) {
          (this as unknown as { __counted?: boolean }).__counted = true;
          w.__gl.made++;
          this.addEventListener("webglcontextlost", () => w.__gl.lost++);
        }
        return context as RenderingContext;
      } as typeof original;
    });
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Level 6" })).toBeVisible();
    const heap: number[] = [];
    for (let visit = 0; visit < 4; visit++) {
      await page.getByRole("link", { name: "Courses" }).first().click();
      await page.getByRole("link", { name: "Your map" }).click();
      await expect(page.locator("[data-scene-state]")).toHaveAttribute(
        "data-scene-state",
        "ready",
        {
          timeout: 60_000,
        },
      );
      await page.getByRole("link", { name: "Home" }).first().click();
      await expect(page.getByRole("link", { name: "Level 6" })).toBeVisible();
      // Next keeps recent routes rendered but hidden for back navigation, so the element may
      // stay; nothing may be visible, and its context must be released (counted below).
      await expect(page.locator("canvas:visible")).toHaveCount(0);
      heap.push(
        await page.evaluate(async () => {
          (window as unknown as { gc?: () => void }).gc?.();
          await new Promise((r) => setTimeout(r, 300));
          return (
            (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
              ?.usedJSHeapSize ?? 0
          );
        }),
      );
    }
    const gl = await page.evaluate(
      () => (window as unknown as { __gl: { made: number; lost: number } }).__gl,
    );
    // Each visit makes a context (a revealed route can briefly make one more before its fresh
    // canvas replaces it), and every one is released once the map is left.
    expect(gl.made).toBeGreaterThanOrEqual(4);
    expect(gl.lost).toBe(gl.made);
    // The heap settles rather than growing visit after visit (allow 15 MB of noise).
    expect(heap[3]! - heap[1]!).toBeLessThan(15 * 1024 * 1024);
  });
});

test.describe("vocabulary rooms", () => {
  test("choose a word from the keyboard; the room follows and Study sends only word IDs", async ({
    page,
  }) => {
    const seen = await mockApi(page, { "POST /v1/review/cards": [] });
    await page.goto("/vocabulary/rooms");
    const word = page.getByRole("button", { name: /^der Apfel/ });
    await expect(word).toBeVisible();
    await word.focus();
    await page.keyboard.press("Enter");
    await expect(word).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Der Apfel ist rot.")).toBeVisible();
    await expect(page.locator("[data-scene-state]")).toHaveAttribute("data-scene-state", "ready", {
      timeout: 60_000,
    });
    await page.getByRole("button", { name: /^Study/ }).click();
    await expect.poll(() => seen.some((r) => r.method === "POST")).toBe(true);
    const post = seen.find((r) => r.method === "POST")!;
    expect(post.path).toBe("/v1/review/cards");
    expect(JSON.parse(post.body ?? "{}")).toEqual({ vocabulary_item_ids: ["word-Apfel"] });
  });

  test("shows the flat plan with 3D off, and still loads under reduced motion", async ({
    page,
  }) => {
    await mockApi(page);
    await page.addInitScript(() => localStorage.setItem("deutschai.sceneQuality", "off"));
    await page.goto("/vocabulary/rooms");
    await expect(page.getByRole("button", { name: /^der Apfel/ })).toBeVisible();
    expect(await sceneState(page)).toBe("fallback");
    await expect(page.locator("canvas")).toHaveCount(0);

    await page.addInitScript(() => localStorage.removeItem("deutschai.sceneQuality"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await expect(page.locator("[data-scene-state]")).toHaveAttribute("data-scene-state", "ready", {
      timeout: 60_000,
    });
  });
});

test.describe("achievements", () => {
  test("joins the leaderboard only when asked, and never sends an XP amount", async ({ page }) => {
    const seen = await mockApi(page, {
      "PUT /v1/me/leaderboard": {
        joined: true,
        alias: "Mutige Eule 27",
        league: "A2",
        week_start: "2026-12-07",
        week_end: "2026-12-13",
        daily_cap: 300,
        entries: [{ rank: 1, alias: "Mutige Eule 27", xp: 120, you: true }],
        you: { rank: 1, alias: "Mutige Eule 27", xp: 120, you: true },
      },
    });
    await page.goto("/achievements");
    await expect(page.getByRole("progressbar", { name: "Level 6" })).toBeVisible();
    expect(seen.some((r) => r.method !== "GET")).toBe(false);
    await page.getByRole("button", { name: "Join the weekly leaderboard" }).click();
    await expect(page.getByText(/You're Mutige Eule 27/)).toBeVisible();
    const writes = seen.filter((r) => r.method !== "GET");
    expect(writes.map((r) => `${r.method} ${r.path}`)).toEqual(["PUT /v1/me/leaderboard"]);
    expect(writes.every((r) => !r.body || !/xp/i.test(r.body))).toBe(true);
  });
});
