// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import SubmissionPage from "@/app/(app)/writing/submissions/[id]/page";
import WriteTaskPage from "@/app/(app)/writing/[taskId]/page";
import type { WritingSubmission, WritingTask } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const push = vi.fn();
const submitWriting = vi.fn();
let params: Record<string, string> = {};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useParams: () => params,
  useSearchParams: () => new URLSearchParams(),
}));

const task: WritingTask = {
  id: "goethe_a2_party",
  exam: "goethe",
  level: "A2",
  text_type: "informal email",
  tone: "informal",
  title: "Goethe-style A2: declining an invitation",
  instructions: "Write an informal email that covers all three points.",
  prompt_de: "Ihr Freund Jonas hat Sie eingeladen.",
  content_points: ["Bedanken Sie sich.", "Sagen Sie ab.", "Schlagen Sie einen Termin vor."],
  min_words: 30,
  max_words: 50,
  minutes: 15,
  rubric: {
    id: "goethe_writing",
    version: 1,
    title: "Goethe-style writing rubric (unofficial)",
    basis: "Not official.",
    validated: false,
    max_points: 16,
  },
  reviewed: false,
};

const result: WritingSubmission = {
  id: "w1",
  created_at: "2026-12-04T10:00:00Z",
  parent_id: null,
  task,
  text: "Leider ich kann nicht kommen.",
  length: { words: 31, min_words: 30, max_words: 50, within: true },
  score: {
    points: 12,
    max_points: 16,
    percent: 75,
    off_task: false,
    note: "A practice score on DeutschAI's own rubric, given by AI. It is not an official exam result and does not predict one.",
  },
  criteria: [
    {
      id: "structures",
      name: "Structures",
      score: 2,
      max: 4,
      justification: "Two word-order errors.",
      band: "Frequent errors; meaning sometimes unclear.",
    },
  ],
  categories: { grammar: 50 },
  content_points: [
    { point: "Bedanken Sie sich.", addressed: true, comment: "Done." },
    { point: "Schlagen Sie einen Termin vor.", addressed: false, comment: "Missing." },
  ],
  errors: [
    {
      category: "verb_position",
      wrong: "Leider ich kann",
      right: "Leider kann ich",
      explanation: "Verb second.",
    },
  ],
  corrected_text: "Leider kann ich nicht kommen.",
  improved_text: "Lieber Jonas, vielen Dank!",
  strengths: ["Friendly tone."],
  improvements: ["Verb position."],
  level_estimate: "A2",
  level_estimate_note: "The AI's estimate, not a certified level.",
  summary: "A good start.",
  exercises: [{ instruction: "Fill.", question: "Leider ___ ich nicht.", answer: "kann" }],
  ai_generated: true,
  model: "gemini-3.8-flash",
  prompt_version: "writing/evaluate@1",
  previous_points: null,
};

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useWritingTasks: () => ({ data: [task], isPending: false, isError: false }),
  useRubric: () => ({ data: undefined, isPending: true }),
  useWritingSubmission: () => ({ data: result, isPending: false, isError: false }),
  submitWriting: (...args: unknown[]) => submitWriting(...args),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

describe("writing a task", () => {
  beforeEach(() => {
    push.mockReset();
    submitWriting.mockReset();
    params = { taskId: "goethe_a2_party" };
  });

  it("shows the task, counts words like the server and opens the result", async () => {
    const user = userEvent.setup();
    submitWriting.mockResolvedValue(result);
    const { container } = withQuery(<WriteTaskPage />);
    expect(screen.getByText("Schlagen Sie einen Termin vor.")).toBeInTheDocument();
    const box = screen.getByLabelText("Your text");
    await user.type(box, "Liebe Mia, wie geht's? Die E-Mail kam.");
    expect(screen.getByText(/7 words, aim for 30 to 50: a bit short/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit for feedback" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/writing/submissions/w1"));
    expect(submitWriting).toHaveBeenCalledWith({
      task_id: "goethe_a2_party",
      text: "Liebe Mia, wie geht's? Die E-Mail kam.",
      text_type: undefined,
      parent_id: undefined,
    });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("asks what kind of text free writing is", async () => {
    const user = userEvent.setup();
    params = { taskId: "free" };
    submitWriting.mockResolvedValue(result);
    withQuery(<WriteTaskPage />);
    await user.click(screen.getByLabelText("Opinion text"));
    await user.type(
      screen.getByLabelText("Your text"),
      "Ich finde Smartphones für Kinder schlecht.",
    );
    await user.click(screen.getByRole("button", { name: "Submit for feedback" }));
    await waitFor(() =>
      expect(submitWriting).toHaveBeenCalledWith(
        expect.objectContaining({ task_id: "free", text_type: "opinion_text" }),
      ),
    );
  });
});

describe("a scored text", () => {
  it("labels the score, explains each criterion and marks the corrections", async () => {
    params = { id: "w1" };
    const { container } = withQuery(<SubmissionPage />);
    expect(screen.getByText(/not an official exam result/)).toBeInTheDocument();
    expect(screen.getByText("Frequent errors; meaning sometimes unclear.")).toBeInTheDocument();
    expect(screen.getByLabelText("Missing")).toBeInTheDocument();
    // The word-order fix shows as a removed and an added word.
    expect(container.querySelector("del")).toHaveTextContent(/removed: (ich|kann)/);
    expect(container.querySelector("ins")).toHaveTextContent(/added: (ich|kann)/);
    expect(screen.getByRole("link", { name: /Rewrite it/ })).toHaveAttribute(
      "href",
      "/writing/goethe_a2_party?parent=w1",
    );
    expect(await axeViolations(container)).toEqual([]);
  });
});
