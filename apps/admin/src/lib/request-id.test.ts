import { describe, expect, it } from "vitest";

import { resolveRequestId } from "./request-id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe("resolveRequestId", () => {
  it("keeps a valid inbound ID", () => {
    expect(resolveRequestId("abc-123.DEF_4")).toBe("abc-123.DEF_4");
  });

  it("replaces missing or malformed IDs with a UUID", () => {
    expect(resolveRequestId(null)).toMatch(UUID);
    expect(resolveRequestId("bad id<script>")).toMatch(UUID);
    expect(resolveRequestId("x".repeat(129))).toMatch(UUID);
  });
});
