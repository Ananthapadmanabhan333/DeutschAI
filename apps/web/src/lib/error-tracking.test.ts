import { describe, expect, it } from "vitest";

import { scrubBreadcrumb, scrubEvent, withoutQuery } from "./error-tracking";

describe("error tracking scrubbers", () => {
  it("drops request bodies, cookies, auth headers, query strings and the user", () => {
    const event = scrubEvent({
      type: undefined,
      request: {
        url: "https://deutschai.test/writing?draft=Ich%20hei%C3%9Fe",
        data: { text: "Ich heiße Priya" },
        cookies: { sb: "session" },
        query_string: "draft=x",
        headers: { Authorization: "Bearer t", "User-Agent": "test" },
      },
      user: { id: "learner" },
    });
    expect(event.request).toEqual({
      url: "https://deutschai.test/writing",
      headers: { "User-Agent": "test" },
    });
    expect(event.user).toBeUndefined();
  });

  it("drops console and input breadcrumbs and strips URLs", () => {
    expect(scrubBreadcrumb({ category: "console", message: "token=abc" })).toBeNull();
    expect(scrubBreadcrumb({ category: "ui.input", message: "typed" })).toBeNull();
    expect(
      scrubBreadcrumb({ category: "fetch", data: { url: "https://api.test/v1/x?q=secret" } }),
    ).toEqual({ category: "fetch", data: { url: "https://api.test/v1/x" } });
    expect(withoutQuery("/a#b")).toBe("/a");
  });
});
