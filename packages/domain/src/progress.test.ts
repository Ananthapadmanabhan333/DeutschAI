import { describe, expect, it } from "vitest";

import { categoryLabel, doneLine, planLine, topMistakes, trendOf, trendText } from "./progress.ts";

const item = (category: string, last: number, previous: number, unresolved = 0, total = 10) => ({
  category,
  unresolved,
  total,
  last_14_days: last,
  previous_14_days: previous,
});

describe("mistake trends", () => {
  it("says how the last two weeks compare", () => {
    expect(trendOf(5, 2)).toBe("rising");
    expect(trendOf(1, 4)).toBe("falling");
    expect(trendOf(3, 3)).toBe("steady");
    expect(trendOf(2, 0)).toBe("new");
    expect(trendOf(0, 0)).toBe("quiet");
    expect(trendText(item("case", 8, 3))).toBe("8 in the last 2 weeks, up from 3");
    expect(trendText(item("case", 2, 9))).toBe("2 in the last 2 weeks, down from 9");
    expect(trendText(item("case", 0, 0))).toBe("None in the last 4 weeks");
  });

  it("puts recent mistakes first and keeps five", () => {
    const items = [
      item("spelling", 1, 0),
      item("case", 15, 5),
      item("gender", 30, 0),
      item("other", 0, 0, 0, 0),
      item("vocabulary", 0, 2, 4),
      item("preposition", 2, 2),
      item("conjugation", 0, 1, 1),
    ];
    expect(topMistakes(items).map((i) => i.category)).toEqual([
      "gender",
      "case",
      "preposition",
      "spelling",
      "vocabulary",
    ]);
    expect(categoryLabel("verb_position")).toBe("Word order");
  });
});

describe("the week", () => {
  const week = {
    minutes: 95,
    planned_minutes: 105,
    days_goal_met: 4,
    active_days: 5,
    lessons_completed: 3,
    texts_written: 1,
    speaking_tasks: 1,
  };
  it("compares practice with the plan", () => {
    expect(planLine(week)).toBe("95 of 105 planned minutes; goal met on 4 days.");
    expect(planLine({ ...week, active_days: 0, minutes: 0 })).toBe(
      "No practice yet; 105 minutes planned.",
    );
    expect(doneLine(week)).toBe("5 active days, 3 lessons, 2 texts or spoken answers");
    expect(
      doneLine({
        ...week,
        active_days: 1,
        lessons_completed: 0,
        texts_written: 0,
        speaking_tasks: 1,
      }),
    ).toBe("1 active day, 1 text or spoken answer");
  });
});
