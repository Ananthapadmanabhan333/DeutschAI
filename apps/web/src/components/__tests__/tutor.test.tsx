// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AnswerView } from "@/components/tutor/answer-view";
import { AskTutor } from "@/components/tutor/ask-tutor";
import { CorrectionView } from "@/components/tutor/correction-view";
import { ExerciseSetView } from "@/components/tutor/practice";
import { RolePlay } from "@/components/tutor/role-play";
import type { ServerEvent } from "@/lib/api/client";
import { tutorKeys, type Conversation, type TutorMessage } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const runTool = vi.fn();
const replace = vi.fn();
let script: ServerEvent[] = [];

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn() }) }));
vi.mock("@/lib/api/client", () => ({
  browserApi: vi.fn(),
  browserEventStream: async (_path: string, _body: unknown, onEvent: (e: ServerEvent) => void) => {
    for (const event of script) onEvent(event);
  },
}));
vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useTeachingContext: () => ({
    data: { level: "A2", level_is_known: true, explanation_language: "en" },
  }),
  runTool: (...args: unknown[]) => runTool(...args),
}));

const correction = {
  is_correct: false,
  corrected: "Ich bin nach Berlin gefahren.",
  errors: [
    {
      category: "conjugation" as const,
      wrong: "habe",
      right: "bin",
      explanation: "fahren takes sein in the Perfekt.",
    },
  ],
  explanation: "Verbs of movement use sein.",
  examples: [{ german: "Ich bin gegangen.", translation: "I went." }],
  exercises: [{ instruction: "Fill the gap.", question: "Wir ___ geflogen.", answer: "sind" }],
};

function message(overrides: Partial<TutorMessage>): TutorMessage {
  return {
    id: "m",
    conversation_id: "c1",
    role: "assistant",
    kind: "text",
    content: "",
    created_at: "2026-12-04T10:00:00Z",
    reply_to_id: null,
    ai_generated: false,
    model: null,
    prompt_version: null,
    ...overrides,
  } as TutorMessage;
}

function withQuery(ui: ReactElement, client = new QueryClient()) {
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("CorrectionView", () => {
  it("marks removed and added words and explains each error", async () => {
    const { container } = withQuery(
      <CorrectionView original="Ich habe nach Berlin gefahren." correction={correction} />,
    );
    expect(container.querySelector("del")).toHaveTextContent("removed: habe");
    expect(container.querySelector("ins")).toHaveTextContent("added: bin");
    expect(screen.getByText("Verb forms")).toBeInTheDocument();
    expect(screen.getByText("fahren takes sein in the Perfekt.")).toBeInTheDocument();
    expect(screen.queryByText("sind")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText("sind")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("AnswerView", () => {
  it("gives no meaning for a word the tutor doesn't recognise", async () => {
    const { container } = render(
      <AnswerView
        answer={message({
          kind: "word",
          ai_generated: true,
          word: {
            recognised: false,
            suggestion: "Plumpsack",
            lemma: "Plumbelsack",
            part_of_speech: "other",
            article: null,
            plural: null,
            meanings: [],
            examples: [],
            notes: ["I don't know this word."],
            verified: [],
          },
        })}
      />,
    );
    expect(screen.getByRole("heading", { name: "Plumbelsack" })).toBeInTheDocument();
    expect(screen.getByText(/doesn’t recognise this word/)).toBeInTheDocument();
    expect(screen.getByText("Plumpsack")).toHaveAttribute("lang", "de");
    expect(screen.queryByRole("list", { name: /meanings/i })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("ExerciseSetView", () => {
  it("checks gap and choice answers without grading them", async () => {
    const user = userEvent.setup();
    withQuery(
      <ExerciseSetView
        topic="Akkusativ"
        items={[
          {
            kind: "gap_fill",
            instruction: "Fill the gap.",
            question: "Ich sehe ___ Hund.",
            options: [],
            answer: "den",
            explanation: "Hund is masculine; sehen takes the accusative.",
          },
          {
            kind: "choice",
            instruction: "Choose.",
            question: "Ich kaufe ___ Apfel.",
            options: ["einen", "ein"],
            answer: "einen",
            explanation: "Apfel is masculine.",
          },
        ]}
      />,
    );
    expect(screen.getByText(/nothing here is graded/)).toBeInTheDocument();
    const [first, second] = screen.getAllByRole("listitem");
    await user.type(within(first!).getByLabelText("Your answer"), "dem");
    await user.click(within(first!).getByRole("button", { name: "Check" }));
    expect(within(first!).getByRole("status")).toHaveTextContent("Not quite");
    await user.click(within(first!).getByRole("button", { name: "Show the answer" }));
    expect(within(first!).getByText("den")).toBeInTheDocument();

    await user.click(within(second!).getByRole("button", { name: "einen" }));
    expect(within(second!).getByRole("status")).toHaveTextContent("Right");
    expect(within(second!).getByText("Apfel is masculine.")).toBeInTheDocument();
  });
});

const conversation: Conversation = {
  id: "c1",
  mode: "role_play",
  title: "Restaurant",
  scenario_code: "restaurant",
  status: "active",
  created_at: "2026-12-04T10:00:00Z",
  last_message_at: null,
};

function LiveRolePlay({ initial }: { initial: TutorMessage[] }) {
  const messages = useQuery({
    queryKey: tutorKeys.messages("c1"),
    queryFn: () => initial,
    initialData: initial,
    staleTime: Infinity,
  });
  return (
    <RolePlay
      conversation={conversation}
      messages={messages.data}
      scenario={{
        code: "restaurant",
        title: "Restaurant",
        summary: "Eating out.",
        tutor_role: "A waiter.",
        learner_role: "A guest.",
        goals: ["Order a drink"],
        phrases: [{ german: "Die Rechnung, bitte.", english: "The bill, please." }],
        min_level: "A1",
        reviewed: false,
      }}
    />
  );
}

describe("RolePlay", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("streams the reply and shows the correction under the learner's message", async () => {
    const user = userEvent.setup();
    const opening = message({ id: "o", content: "Guten Tag! Was möchten Sie trinken?" });
    const sent = message({ id: "u1", role: "user", content: "Ich habe nach Berlin gefahren." });
    script = [
      { event: "message", data: sent },
      { event: "delta", data: { text: "Schön! " } },
      {
        event: "reply",
        data: message({
          id: "a1",
          content: "Schön! Was trinken Sie?",
          ai_generated: true,
          model: "gemini-3.8-flash",
        }),
      },
      {
        event: "feedback",
        data: message({
          id: "f1",
          kind: "correction",
          reply_to_id: "u1",
          ai_generated: true,
          correction,
        }),
      },
      { event: "done", data: {} },
    ];
    const { container } = withQuery(<LiveRolePlay initial={[opening]} />);

    // A useful phrase goes into the message box.
    await user.click(screen.getByRole("button", { name: /Die Rechnung, bitte\./ }));
    const box = screen.getByLabelText("Your message in German");
    expect(box).toHaveValue("Die Rechnung, bitte.");
    await user.clear(box);
    await user.type(box, "Ich habe nach Berlin gefahren.{Enter}");

    // Once in the conversation, once in the screen-reader announcement.
    expect(await screen.findAllByText("Schön! Was trinken Sie?")).toHaveLength(2);
    expect(screen.getByText("AI-generated, can contain mistakes")).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector("del")).toHaveTextContent("habe"));
    await user.click(screen.getByRole("button", { name: /Why\? 1 correction/ }));
    expect(screen.getByText("fahren takes sein in the Perfekt.")).toBeInTheDocument();
    expect(box).toHaveValue("");
    expect(await axeViolations(container)).toEqual([]);
  });

  it("shows why a turn failed", async () => {
    const user = userEvent.setup();
    script = [
      { event: "message", data: message({ id: "u2", role: "user", content: "Hallo du" }) },
      {
        event: "error",
        data: {
          type: "https://errors.deutschai.app/ai_stream_interrupted",
          code: "ai_stream_interrupted",
          title: "The answer was interrupted",
          status: 502,
          correlation_id: "req-1",
        },
      },
    ];
    withQuery(<LiveRolePlay initial={[]} />);
    await user.type(screen.getByLabelText("Your message in German"), "Hallo du{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The answer was interrupted. Send your message again.",
    );
  });
});

describe("AskTutor", () => {
  beforeEach(() => {
    runTool.mockReset();
    replace.mockReset();
  });

  it("runs the chosen tool and opens the new conversation", async () => {
    const user = userEvent.setup();
    runTool.mockResolvedValue({
      conversation: { ...conversation, id: "q1", mode: "qa", scenario_code: null },
      request: message({ id: "r1", role: "user", kind: "translation", content: "Where?" }),
      answer: message({
        id: "a1",
        kind: "translation",
        reply_to_id: "r1",
        translation: { translation: "Wo?", alternatives: [], notes: [] },
      }),
    });
    const { container } = withQuery(<AskTutor conversationId={null} messages={[]} />);
    await user.click(screen.getByRole("tab", { name: "Translate" }));
    await user.click(screen.getByRole("button", { name: /English → German/ }));
    expect(screen.getByRole("button", { name: /German → English/ })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Text to translate"), "Wo ist das?");
    await user.click(screen.getByRole("button", { name: "Translate" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/tutor/q1?tool=translate"));
    expect(runTool).toHaveBeenCalledWith(
      { tool: "translate", text: "Wo ist das?", direction: "from_german" },
      null,
    );
    expect(await axeViolations(container)).toEqual([]);
  });

  it("explains the scaffolding rule when a graded question is asked", async () => {
    const user = userEvent.setup();
    const { ApiError } = await import("@deutschai/api-client");
    runTool.mockRejectedValue(
      new ApiError({
        type: "x",
        title: "Finish your exercise first",
        status: 409,
        code: "tutor_graded_question",
        correlation_id: null,
        detail: "This looks like a question from an exercise you're answering now.",
      }),
    );
    withQuery(<AskTutor conversationId="q1" messages={[]} />);
    await user.type(screen.getByLabelText(/Your German sentence/), "Ich fahre mit dem Bus.");
    await user.click(screen.getByRole("button", { name: "Check" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("an exercise you're answering now");
  });
});
