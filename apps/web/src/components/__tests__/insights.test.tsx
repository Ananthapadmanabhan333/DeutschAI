// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PracticePlayer } from "@/components/insights/practice-player";
import { Recommendations } from "@/components/insights/recommendations";
import type { PracticeItem, PracticeSession, Recommendation } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const answerPractice = vi.fn();
let recommendations: Recommendation[] = [];

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  answerPractice: (...args: unknown[]) => answerPractice(...args),
  useRecommendations: () => ({ data: recommendations, isPending: false, isError: false }),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

function item(id: string, prompt: string, reason: string): PracticeItem {
  return {
    id,
    position: Number(id.slice(1)),
    reason,
    question: {
      id: `q${id}`,
      position: 1,
      type: "single_choice",
      prompt,
      points: 1,
      payload: {
        options: [
          { id: "a", text: "dem" },
          { id: "b", text: "den" },
        ],
      },
    },
    answered: false,
    is_correct: null,
    response: null,
    correct_answer: null,
    explanation: null,
  };
}

const session: PracticeSession = {
  id: "s1",
  created_at: "2026-12-04T10:00:00Z",
  completed_at: null,
  personalised: true,
  focus_topic: null,
  item_count: 2,
  correct_count: 0,
  items: [
    item("i1", "Ich fahre mit ___ Bus.", "Your estimated mastery of Dativ is 40% (1 of 3 right)."),
    item("i2", "Ich sehe ___ Hund.", "You got this wrong on 03 December."),
  ],
};

describe("PracticePlayer", () => {
  beforeEach(() => answerPractice.mockReset());

  it("says why each question was chosen, checks answers and ends with the score", async () => {
    const user = userEvent.setup();
    answerPractice
      .mockResolvedValueOnce({
        ...session.items[0],
        answered: true,
        is_correct: true,
        response: { option_id: "a" },
        correct_answer: { correct_option_id: "a" },
        explanation: { en: "mit takes the dative." },
      })
      .mockResolvedValueOnce({
        ...session.items[1],
        answered: true,
        is_correct: false,
        response: { option_id: "a" },
        correct_answer: { correct_option_id: "b" },
        explanation: { en: "sehen takes the accusative." },
      });
    const { container } = withQuery(<PracticePlayer session={session} />);

    expect(screen.getByText(/Your estimated mastery of Dativ is 40%/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
    await user.click(screen.getByLabelText("dem"));
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Correct")).toBeInTheDocument();
    expect(answerPractice).toHaveBeenCalledWith("s1", "i1", { option_id: "a" });
    await user.click(screen.getByRole("button", { name: "Next question" }));

    expect(screen.getByText("You got this wrong on 03 December.")).toBeInTheDocument();
    await user.click(screen.getByLabelText("dem"));
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByText("Not quite")).toBeInTheDocument();
    expect(screen.getByText("sehen takes the accusative.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "See result" }));

    expect(screen.getByRole("status")).toHaveTextContent("1 of 2 right");
    expect(screen.getByText(/Practice isn't graded/)).toBeInTheDocument();
  });
});

describe("Recommendations", () => {
  it("links each suggestion and shows its evidence and basis on request", async () => {
    const user = userEvent.setup();
    recommendations = [
      {
        kind: "practise_topic",
        title: "Practise Dativ",
        reason: "2 of your 3 answers on Dativ were wrong.",
        evidence: ["2 of 3 answers right; recent answers count more."],
        href: "/practice",
        basis: "checked_results",
        action: { practice_topic_id: "t1" },
      },
      {
        kind: "tutor_observation",
        title: "Ask the tutor for case exercises",
        reason: "The AI tutor noticed 3 case errors.",
        evidence: ["3 AI-reported case errors in the last 30 days."],
        href: "/tutor/ask?tool=exercises",
        basis: "ai_observation",
        action: {},
      },
    ];
    const { container } = withQuery(<Recommendations />);
    expect(screen.getByRole("link", { name: /Start: Practise Dativ/ })).toHaveAttribute(
      "href",
      "/practice?topic=t1",
    );
    await user.click(screen.getAllByRole("button", { name: /^Why\?/ })[1]!);
    expect(screen.getByText("Based on an AI observation that nobody checked")).toBeInTheDocument();
    expect(screen.getByText("3 AI-reported case errors in the last 30 days.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
