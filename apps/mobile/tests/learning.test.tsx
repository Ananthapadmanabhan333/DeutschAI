import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { screen, userEvent } from "@testing-library/react-native";
import type { ReactElement } from "react";

import ReviewScreen from "@/app/review";
import { QuizPlayer } from "@/components/learning/quiz-player";

import { renderWithProviders } from "./render";

const mockStartAttempt = jest.fn();
const mockAnswerQuestion = jest.fn();
const mockSubmitAttempt = jest.fn();
const mockAnswerCard = jest.fn();
let mockQueue: unknown[] = [];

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
      type: "gap_fill",
      prompt: "Complete the sentence.",
      payload: { text: "Ich ___ Rahul." },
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

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn(), replace: jest.fn() }),
}));
const mockRecord = jest.fn();
let mockOnline: boolean | null = true;
jest.mock("@/lib/auth", () => ({ useAuth: () => ({ session: { user: { id: "u1" } } }) }));
jest.mock("@/lib/offline/sync", () => ({
  useSync: () => ({ online: mockOnline, pendingCount: 0, record: mockRecord }),
  useOffline: () => mockOnline === false,
}));
jest.mock("@/lib/queries", () => ({
  useExercise: () => ({ data: exercise, isPending: false, isError: false }),
  startAttempt: (...args: unknown[]) => mockStartAttempt(...args),
  answerQuestion: (...args: unknown[]) => mockAnswerQuestion(...args),
  submitAttempt: (...args: unknown[]) => mockSubmitAttempt(...args),
  useReviewStats: () => ({
    data: {
      due_now: mockQueue.length,
      due_today: mockQueue.length,
      reviewed_today: 0,
      total_cards: 2,
    },
    isRefetching: false,
  }),
  useReviewQueue: () => ({
    data: mockQueue,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  answerCard: (...args: unknown[]) => mockAnswerCard(...args),
}));

function renderWithQuery(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const attempt = { id: "att1", responses: [], score_points: null, max_points: 2, passed: null };

describe("QuizPlayer", () => {
  beforeEach(() => {
    mockStartAttempt.mockReset().mockResolvedValue(attempt);
    mockAnswerQuestion.mockReset();
    mockSubmitAttempt.mockReset();
  });

  it("checks each answer on the server, shows the correction, and reports the result", async () => {
    mockAnswerQuestion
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
        correct_answer: { accepted: [["heiße", "bin"]] },
        explanation: {},
      });
    mockSubmitAttempt.mockResolvedValue({
      ...attempt,
      status: "submitted",
      score_points: "1",
      score_percent: "50",
      passed: false,
    });
    const onResult = jest.fn();
    const user = userEvent.setup();
    await renderWithQuery(<QuizPlayer exerciseId="ex1" onResult={onResult} />);

    expect(await screen.findByText("Wie ___ Sie?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Check" })).toBeDisabled();
    await user.press(screen.getByRole("radio", { name: "heißt" }));
    await user.press(screen.getByRole("button", { name: "Check" }));

    expect(mockAnswerQuestion).toHaveBeenCalledWith("att1", "q1", { option_id: "a" });
    expect(await screen.findByText("Not quite")).toBeTruthy();
    expect(screen.getByText("Correct answer: heißen")).toBeTruthy();
    expect(screen.getByText("Formal Sie uses heißen.")).toBeTruthy();

    await user.press(screen.getByRole("button", { name: "Next question" }));
    await user.type(screen.getByLabelText("Gap 1"), " bin ");
    await user.press(screen.getByRole("button", { name: "Check" }));
    // Gap answers are trimmed before they are sent.
    expect(mockAnswerQuestion).toHaveBeenLastCalledWith("att1", "q2", { gaps: ["bin"] });
    expect(await screen.findByText("Correct")).toBeTruthy();

    await user.press(screen.getByRole("button", { name: "See result" }));
    expect(await screen.findByText("50%")).toBeTruthy();
    expect(
      screen.getByText("Not passed yet. Look at the explanations and try again."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(onResult).toHaveBeenCalledWith(expect.objectContaining({ passed: false }));
  });

  it("resumes an unfinished attempt at the first unanswered question", async () => {
    mockStartAttempt.mockResolvedValue({
      ...attempt,
      responses: [{ question_id: "q1", response: { option_id: "b" } }],
    });
    await renderWithQuery(<QuizPlayer exerciseId="ex1" />);
    expect(await screen.findByText("Complete the sentence.")).toBeTruthy();
    expect(screen.getByText("2 of 2")).toBeTruthy();
  });
});

describe("ReviewScreen", () => {
  beforeEach(() => {
    mockAnswerCard.mockReset();
    mockRecord.mockReset();
    mockOnline = true;
  });

  it("reveals a meaning card and sends the learner's rating", async () => {
    mockQueue = [{ id: "c1", kind: "meaning", word }];
    mockAnswerCard.mockResolvedValue({ card: {}, correct: null, correct_article: null });
    const user = userEvent.setup();
    await renderWithQuery(<ReviewScreen />);

    expect(screen.queryByText("Mr; gentleman")).toBeNull();
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    expect(screen.getByText("Mr; gentleman")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Good: I knew it" }));

    expect(mockAnswerCard).toHaveBeenCalledWith("c1", { rating: "good" });
    expect(await screen.findByText("Done for now")).toBeTruthy();
  });

  it("checks the article on the server and shows the right one", async () => {
    mockQueue = [{ id: "c2", kind: "article", word }];
    mockAnswerCard.mockResolvedValue({ card: {}, correct: false, correct_article: "der" });
    const user = userEvent.setup();
    await renderWithQuery(<ReviewScreen />);

    await user.press(screen.getByRole("button", { name: "die" }));
    expect(mockAnswerCard).toHaveBeenCalledWith("c2", { article: "die" });
    expect(await screen.findByText("Not quite: der Herr")).toBeTruthy();
    await user.press(screen.getByRole("button", { name: "Next card" }));
    expect(await screen.findByText("Done for now")).toBeTruthy();
  });

  it("queues the answer while offline and checks the article on the phone", async () => {
    mockOnline = false;
    mockQueue = [{ id: "c3", kind: "article", word }];
    const user = userEvent.setup();
    await renderWithQuery(<ReviewScreen />);

    await user.press(screen.getByRole("button", { name: "der" }));
    expect(mockAnswerCard).not.toHaveBeenCalled();
    expect(mockRecord).toHaveBeenCalledWith("review.answered", { card_id: "c3", article: "der" });
    expect(await screen.findByText(/der Herr/)).toBeTruthy();
  });

  it("explains what to do when nothing is due", async () => {
    mockQueue = [];
    await renderWithQuery(<ReviewScreen />);
    expect(screen.getByText("Nothing to review right now")).toBeTruthy();
  });
});
