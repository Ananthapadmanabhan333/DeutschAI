// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn(async () => ({ data: { stored: 1, dropped: 0, consent: true } }));
vi.mock("./api/client", () => ({ browserApi: () => ({ POST: post }) }));

const { featureOf, flush, setAnalyticsConsent, track } = await import("./analytics");

beforeEach(() => {
  vi.useFakeTimers();
  post.mockClear();
});
afterEach(() => {
  setAnalyticsConsent(false);
  vi.useRealTimers();
});

describe("product events", () => {
  it("sends nothing before the learner decides, then only if they allow it", async () => {
    setAnalyticsConsent(null);
    track("onboarding_step_viewed", { step: "route" });
    track("onboarding_step_completed", { step: "route" });
    await vi.runAllTimersAsync();
    expect(post).not.toHaveBeenCalled();

    setAnalyticsConsent(true);
    await vi.runAllTimersAsync();
    expect(post).toHaveBeenCalledTimes(1);
    const body = (post.mock.calls[0] as unknown[])[1] as { body: { events: { name: string }[] } };
    expect(body.body.events.map((e) => e.name)).toEqual([
      "onboarding_step_viewed",
      "onboarding_step_completed",
    ]);
  });

  it("discards waiting events when the learner declines, and records nothing after", async () => {
    setAnalyticsConsent(null);
    track("paywall_viewed", { surface: "plans_page" });
    setAnalyticsConsent(false);
    track("paywall_viewed", { surface: "plans_page" });
    setAnalyticsConsent(true);
    await flush();
    expect(post).not.toHaveBeenCalled();
  });

  it("knows which area a page belongs to", () => {
    expect(featureOf("/tutor/ask")).toBe("tutor");
    expect(featureOf("/lessons/abc")).toBe("courses");
    expect(featureOf("/account/billing")).toBe("plan");
    expect(featureOf("/settings")).toBeNull();
  });
});
