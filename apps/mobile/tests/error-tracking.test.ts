import { scrubBreadcrumb, scrubEvent, startErrorTracking } from "@/lib/error-tracking";

describe("crash reporting", () => {
  it("is off without a DSN", () => {
    expect(startErrorTracking()).toBe(false);
  });

  it("drops what learners typed, headers, query strings and the user", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        url: "https://api.test/v1/writing?draft=x",
        data: { text: "Ich heiße Priya" },
        headers: { Authorization: "Bearer t" },
      },
      user: { id: "learner" },
    });
    expect(event.request).toEqual({ url: "https://api.test/v1/writing" });
    expect(event.user).toBeUndefined();
    expect(scrubBreadcrumb({ category: "console", message: "x" })).toBeNull();
    expect(scrubBreadcrumb({ category: "xhr", data: { url: "https://api.test/a?b=c" } })).toEqual({
      category: "xhr",
      data: { url: "https://api.test/a" },
    });
  });
});
