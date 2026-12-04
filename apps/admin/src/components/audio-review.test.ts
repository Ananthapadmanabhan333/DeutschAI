import { describe, expect, it } from "vitest";

import { clock, parseSegments, segmentsToText } from "./audio-review";

describe("timed sentences", () => {
  const segments = [
    { start_ms: 0, end_ms: 2400, text: "Guten Tag!" },
    { start_ms: 2900, end_ms: 61_250, text: "Was möchten Sie trinken?" },
  ];

  it("round-trips through the editable lines", () => {
    const text = segmentsToText(segments);
    expect(text).toBe("0.00 2.40 Guten Tag!\n2.90 61.25 Was möchten Sie trinken?");
    expect(parseSegments(`${text}\n\n`)).toEqual({ segments });
  });

  it("accepts decimal commas and names the first bad line", () => {
    expect(parseSegments("0,5 1,0 Hallo.")).toEqual({
      segments: [{ start_ms: 500, end_ms: 1000, text: "Hallo." }],
    });
    expect(parseSegments("0 1 Hallo.\nTschüss")).toEqual({ badLine: 2 });
  });

  it("shows times as minutes, seconds and tenths", () => {
    expect(clock(83_400)).toBe("1:23.4");
    expect(clock(5_000)).toBe("0:05.0");
  });
});
