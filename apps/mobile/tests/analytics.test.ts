import { flush, setAnalyticsConsent, track } from "@/lib/analytics";

const mockPost = jest.fn(async () => ({ data: { stored: 1, dropped: 0, consent: true } }));
jest.mock("@/lib/api", () => ({
  // Called lazily: the factory runs before mockPost is initialised.
  api: { POST: (...args: unknown[]) => (mockPost as (...a: unknown[]) => unknown)(...args) },
}));

beforeEach(() => {
  jest.useFakeTimers();
  mockPost.mockClear();
});
afterEach(() => {
  setAnalyticsConsent(false);
  jest.useRealTimers();
});

describe("product events on the phone", () => {
  it("waits for the learner's choice and sends only after they allow it", async () => {
    setAnalyticsConsent(null);
    track("onboarding_step_viewed", { step: "exam" });
    await flush();
    expect(mockPost).not.toHaveBeenCalled();
    setAnalyticsConsent(true);
    await flush();
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [, options] = mockPost.mock.calls[0] as unknown as [
      string,
      { body: { events: { name: string; platform: string }[] } },
    ];
    expect(options.body.events[0]!.name).toBe("onboarding_step_viewed");
    expect(["android", "ios"]).toContain(options.body.events[0]!.platform);
  });

  it("drops waiting events when the learner declines", async () => {
    setAnalyticsConsent(null);
    track("paywall_viewed", { surface: "plan_page" });
    setAnalyticsConsent(false);
    setAnalyticsConsent(true);
    await flush();
    expect(mockPost).not.toHaveBeenCalled();
  });
});
