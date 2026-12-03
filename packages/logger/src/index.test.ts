import { describe, expect, it } from "vitest";

import { createLogger, REDACTED, redact, type LogLevel } from "./index";

function capture() {
  const lines: { level: LogLevel; line: string }[] = [];
  return { lines, sink: (level: LogLevel, line: string) => lines.push({ level, line }) };
}

const fixedNow = () => new Date("2026-12-03T10:00:00.000Z");

describe("createLogger", () => {
  it("writes one JSON line with the shared core fields", () => {
    const { lines, sink } = capture();
    const log = createLogger({ service: "web", environment: "test", sink, now: fixedNow });
    log.info("page.rendered", { route: "/" });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0]!.line)).toEqual({
      timestamp: "2026-12-03T10:00:00.000Z",
      level: "info",
      event: "page.rendered",
      service: "web",
      environment: "test",
      route: "/",
    });
  });

  it("drops records below the configured level", () => {
    const { lines, sink } = capture();
    const log = createLogger({ service: "web", environment: "test", level: "warn", sink });
    log.info("ignored");
    log.error("kept");
    expect(lines.map((l) => l.level)).toEqual(["error"]);
  });

  it("binds fields on child loggers", () => {
    const { lines, sink } = capture();
    const log = createLogger({ service: "web", environment: "test", sink }).child({
      request_id: "r-1",
    });
    log.warn("slow.request");
    expect(JSON.parse(lines[0]!.line).request_id).toBe("r-1");
  });

  it("redacts sensitive values at any depth", () => {
    const { lines, sink } = capture();
    const log = createLogger({ service: "web", environment: "test", sink });
    log.info("auth.event", { headers: { Authorization: "Bearer x" }, user: { email: "a@b.c" } });
    const record = JSON.parse(lines[0]!.line);
    expect(record.headers.Authorization).toBe(REDACTED);
    expect(record.user.email).toBe(REDACTED);
  });

  it("renders a readable line in pretty mode", () => {
    const { lines, sink } = capture();
    const log = createLogger({
      service: "mobile",
      environment: "local",
      format: "pretty",
      sink,
      now: fixedNow,
    });
    log.error("sync.failed", { attempt: 2 });
    expect(lines[0]!.line).toBe(
      '2026-12-03T10:00:00.000Z ERROR sync.failed {"service":"mobile","environment":"local","attempt":2}',
    );
  });
});

describe("redact", () => {
  it("serialises errors without losing the message", () => {
    expect(redact(new Error("boom"))).toMatchObject({ name: "Error", message: "boom" });
  });
});
