// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ReviewPage from "@/app/(app)/review/page";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { axeViolations } from "@/test/axe";

const startAttempt = vi.fn();
const answerQuestion = vi.fn();
const submitAttempt = vi.fn();
const answerCard = vi.fn();
let queue: unknown[] = [];

const exercise = {
  id: "ex1",
  title: "Check: greetings",
  questions: [
    {
      id: "q1",
      position: 1,
      type: "single_choice",
      prompt: "Wie ___ Sie?",
      payload: {
        options: [
          { id: "a", text: "heißt" },
          { id: "b", text: "heißen" },
        ],
      },
    },
    {
      id: "q2",
      position: 2,
      type: "word_order",
      prompt: "Put the words in order.",
      // Shuffled by the server; "ist" appears once.
      payload: { tokens: ["Name", "ist", "Mein", "Anju"] },
    },
  ],
};

const word = {
  id: "w1",
  lemma: "Herr",
  article: "der",
  plural: "Herren",
  part_of_speech: "noun",
  translations: { en: "Mr; gentleman" },
  example_de: "Herr Becker ist mein Chef.",
  example_translations: { en: "Mr Becker is my boss." },
};

vi.mock("@/lib/api/queries", () => ({
  useExercise: () => ({ data: exercise, isPending: false, isError: false }),
  startAttempt: (...args: unknown[]) => startAttempt(...args),
  answerQuestion: (...args: unknown[]) => answerQuestion(...args),
  submitAttempt: (...args: unknown[]) => submitAttempt(...args),
  useReviewStats: () => ({
    data: { due_now: queue.length, due_today: queue.length, reviewed_today: 0, total_cards: 2 },
  }),
  useReviewQueue: () => ({ data: queue, isPending: false, isError: false, refetch: vi.fn() }),
  answerCard: (...args: unknown[]) => answerCard(...args),
}));

function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const attempt = { id: "att1", responses: [], score_points: null, max_points: 2, passed: null };

describe("QuizPlayer", () => {
  beforeEach(() => {
    startAttempt.mockReset().mockResolvedValue(attempt);
    answerQuestion.mockReset();
    submitAttempt.mockReset();
  });

  it("checks answers one at a time and ends with the score", async () => {
    answerQuestion
      .mockResolvedValueOnce({
        question_id: "q1",
        is_correct: false,
        score: "0",
        correct_answer: { correct_option_id: "b" },
        explanation: { en: "Formal Sie uses heißen." },
      })
      .mockResolvedValueOnce({
        question_id: "q2",
        is_correct: true,
        score: "1",
        correct_answer: { accepted_orders: [["Mein", "Name", "ist", "Anju"]] },
        explanation: {},
      });
    submitAttempt.mockResolvedValue({
      ...attempt,
      status: "submitted",
      score_points: "1",
      score_percent: "50",
      passed: false,
    });
    const user = userEvent.setup();
    const { container } = renderWithQuery(<QuizPlayer exerciseId="ex1" />);

    expect(await screen.findByRole("heading", { name: "Wie ___ Sie?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
    expect(await axeViolations(container)).toEqual([]);

    await user.click(screen.getByRole("radio", { name: "heißt" }));
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(answerQuestion).toHaveBeenCalledWith("att1", "q1", { option_id: "a" });
    const feedback = await screen.findByRole("status");
    expect(feedback).toHaveTextContent("Not quite");
    expect(feedback).toHaveTextContent("Correct answer: heißen");
    expect(feedback).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Next question" }));
    for (const word of ["Mein", "Name", "ist", "Anju"]) {
      await user.click(screen.getByRole("button", { name: word }));
    }
    // A placed word can be taken back out.
    await user.click(screen.getByRole("button", { name: "Remove Anju" }));
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Anju" }));
    await user.click(screen.getByRole("button", { name: "Check" }));
    // Only the order goes to the API, not the token positions.
    expect(answerQuestion).toHaveBeenLastCalledWith("att1", "q2", {
      order: ["Mein", "Name", "ist", "Anju"],
    });

    await user.click(await screen.findByRole("button", { name: "See result" }));
    expect(await screen.findByText("50%")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 points.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("resumes an unfinished attempt", async () => {
    startAttempt.mockResolvedValue({
      ...attempt,
      responses: [{ question_id: "q1", response: { option_id: "b" } }],
    });
    renderWithQuery(<QuizPlayer exerciseId="ex1" />);
    expect(await screen.findByText("Question 2 of 2")).toBeInTheDocument();
  });
});

describe("ReviewPage", () => {
  beforeEach(() => answerCard.mockReset());

  it("reveals a meaning card with the keyboard and rates it", async () => {
    queue = [{ id: "c1", kind: "meaning", word }];
    answerCard.mockResolvedValue({ card: {}, correct: null, correct_article: null });
    const user = userEvent.setup();
    renderWithQuery(<ReviewPage />);

    expect(screen.queryByText("Mr; gentleman")).not.toBeInTheDocument();
    await user.keyboard(" ");
    expect(screen.getByText("Mr; gentleman")).toBeInTheDocument();
    await user.keyboard("3");
    expect(answerCard).toHaveBeenCalledWith("c1", { rating: "good" });
    expect(await screen.findByText("Done for now")).toBeInTheDocument();
  });

  it("checks the article and shows the right one", async () => {
    queue = [{ id: "c2", kind: "article", word }];
    answerCard.mockResolvedValue({ card: {}, correct: false, correct_article: "der" });
    const user = userEvent.setup();
    renderWithQuery(<ReviewPage />);

    await user.click(screen.getByRole("button", { name: /^die/ }));
    expect(answerCard).toHaveBeenCalledWith("c2", { article: "die" });
    expect(await screen.findByText(/Not quite:/)).toHaveTextContent("Not quite:der Herr");
    await waitFor(() => expect(screen.getByRole("button", { name: "Next card" })).toHaveFocus());
    await user.keyboard("{Enter}");
    expect(await screen.findByText("Done for now")).toBeInTheDocument();
  });

  it("points to new words when nothing is due", () => {
    queue = [];
    renderWithQuery(<ReviewPage />);
    expect(screen.getByText("Nothing to review right now")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find words to study" })).toHaveAttribute(
      "href",
      "/vocabulary",
    );
  });
});
