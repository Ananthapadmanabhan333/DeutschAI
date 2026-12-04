// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ExamAudioControl } from "@/components/exams/exam-audio";
import { countdown, phaseText } from "@/components/exams/labels";
import { ReadinessPanel } from "@/components/exams/overview";
import { PartView } from "@/components/exams/part-view";
import { ResultView } from "@/components/exams/result-view";
import type { ExamAttempt, ExamAudio, ExamPlan, ExamReadiness, PaperPart } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const play = vi.fn();
const rescore = vi.fn();

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  playExamAudio: (...args: unknown[]) => play(...args),
  rescoreExamAttempt: (...args: unknown[]) => rescore(...args),
  useSpeechConsent: () => ({ isPending: false, data: { processing: false } }),
  useSetExamPlan: () => ({ mutate: vi.fn(), isPending: false }),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
  play.mockReset();
  rescore.mockReset();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const plan: ExamPlan = {
  blueprint_id: "goethe_a1",
  short_name: "Goethe A1",
  exam_date: "2026-12-24",
  focus_modules: [],
  days_left: 20,
  phase: "sprint",
  suggested_blueprint_id: null,
};

describe("labels", () => {
  it("counts down in minutes and hours, never below zero", () => {
    expect(countdown(65)).toBe("1:05");
    expect(countdown(3723)).toBe("1:02:03");
    expect(countdown(-4)).toBe("0:00");
  });

  it("tells the learner what each phase of the plan means", () => {
    expect(phaseText(plan)).toMatch(/20 days to go: exam sprint/);
    expect(phaseText({ ...plan, days_left: 1, phase: "final_days" })).toMatch(/Keep it light/);
    expect(phaseText({ ...plan, exam_date: null, days_left: null, phase: null })).toBeNull();
  });
});

describe("ReadinessPanel", () => {
  it("labels every status as a practice estimate and links the weakest part to practice", async () => {
    const readiness: ExamReadiness = {
      plan,
      notes: [],
      modules: [
        {
          key: "hoeren",
          title: "Hören",
          target_percent: 60,
          latest_percent: 80,
          trend: 12,
          status: "practice_ready",
          mocks: [
            { attempt_id: "a1", completed_at: "2026-12-01T10:00:00Z", percent: 68 },
            { attempt_id: "a2", completed_at: "2026-12-03T10:00:00Z", percent: 80 },
          ],
          gaps: [
            {
              module_key: "hoeren",
              part_key: "h2",
              title: "Hören Teil 2",
              percent: 50,
              practice: { paper_id: "p1", module_key: "hoeren", part_key: "h2" },
            },
          ],
          label: "practice_estimate",
          band_percent: null,
        },
        {
          key: "lesen",
          title: "Lesen",
          target_percent: 60,
          latest_percent: null,
          trend: null,
          status: "no_evidence",
          mocks: [],
          gaps: [],
          label: "practice_estimate",
          band_percent: null,
        },
      ],
    };
    const { container } = render(<ReadinessPanel readiness={readiness} />);
    expect(screen.getAllByText(/Practice estimate/)).toHaveLength(2);
    expect(screen.getByText("Practice-ready")).toBeInTheDocument();
    expect(screen.getByText("+12 since the mock before")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Practise Hören Teil 2" })).toHaveAttribute(
      "href",
      "/exams/papers/p1#practice-hoeren-h2",
    );
    expect(screen.getByText("Take a timed mock to see where you stand.")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

const limited: ExamAudio = {
  id: "g1_h2_1",
  url: null,
  url_expires_at: null,
  plays_allowed: 2,
  plays_used: 1,
  duration_ms: 4000,
  speakers: ["Ansage (computer-generated voice)"],
  synthetic: true,
  transcript: null,
};

describe("ExamAudioControl", () => {
  it("in a mock, asks the server for each play and stops at the exam's limit", async () => {
    play.mockResolvedValue({
      audio_id: "g1_h2_1",
      plays_used: 2,
      plays_left: 0,
      url: "/v1/media/audio/x?exp=1&sig=s",
      url_expires_at: "2026-12-04T18:00:00Z",
    });
    render(<ExamAudioControl attemptId="att" audio={limited} label="text 1" />);
    expect(screen.getByText("1 of 2 plays left")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Play text 1" }));
    expect(play).toHaveBeenCalledWith("att", "g1_h2_1");
    expect(await screen.findByText("Played 2 times")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Play text 1" })).toBeDisabled();
  });

  it("in practice, is a normal player", () => {
    render(
      <ExamAudioControl
        attemptId="att"
        audio={{ ...limited, url: "/v1/media/audio/x", plays_allowed: null }}
        label="text 1"
      />,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector("audio")).toHaveAttribute(
      "src",
      "http://api.test/v1/media/audio/x",
    );
  });
});

const choicePart: PaperPart = {
  key: "l1",
  title: "Teil 1",
  task: "single_choice",
  description: "Right or wrong?",
  instructions: "Sind die Sätze richtig oder falsch?",
  instructions_en: "Right or wrong?",
  texts: [{ id: "t", title: "E-Mail", body: "Ich wohne jetzt in Köln." }],
  audio: [],
  items: [
    {
      id: "i1",
      prompt: "Olga wohnt in Köln.",
      text_id: "t",
      audio_id: null,
      options: [
        { id: "a", text: "Richtig", text_id: null },
        { id: "b", text: "Falsch", text_id: null },
      ],
      response: null,
      correct: null,
      answer: null,
      explanation: null,
    },
  ],
  writing: null,
  speaking: null,
  score: null,
};

describe("PartView", () => {
  it("takes answers while the part runs", async () => {
    const onAnswer = vi.fn();
    const { container } = withQuery(
      <PartView
        attemptId="att"
        part={choicePart}
        editable
        answers={{}}
        onAnswer={onAnswer}
        text=""
        onText={vi.fn()}
        onAttempt={vi.fn()}
      />,
    );
    expect(screen.getByText("Ich wohne jetzt in Köln.").closest("[lang]")).toHaveAttribute(
      "lang",
      "de",
    );
    await userEvent.click(screen.getByLabelText(/Richtig/));
    expect(onAnswer).toHaveBeenCalledWith("i1", { option_id: "a" });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("after hand-in, shows the right answer and why", () => {
    const checked: PaperPart = {
      ...choicePart,
      score: { points: 0, max: 1, status: "scored", detail: null },
      items: [
        {
          ...choicePart.items[0]!,
          response: { option_id: "b" },
          correct: false,
          answer: "a",
          explanation: "She says: Ich wohne jetzt in Köln.",
        },
      ],
    };
    withQuery(
      <PartView
        attemptId="att"
        part={checked}
        editable={false}
        answers={{}}
        onAnswer={vi.fn()}
        text=""
        onText={vi.fn()}
        onAttempt={vi.fn()}
      />,
    );
    expect(screen.getByText(/Not quite\. The answer: a\) Richtig\./)).toBeInTheDocument();
    expect(screen.getByText("0 of 1 points")).toBeInTheDocument();
    expect(screen.getByLabelText(/Falsch/)).toBeDisabled();
  });

  it("asks for voice consent before a speaking part", () => {
    withQuery(
      <PartView
        attemptId="att"
        part={{
          ...choicePart,
          key: "m2",
          task: "speaking",
          texts: [],
          items: [],
          speaking: {
            id: "exam_a1_cards_food",
            title: "Cards",
            prompt_de: "Thema: Essen und Trinken.",
            instructions: "Ask a question with each card.",
            content_points: ["Frühstück", "Kaffee"],
            prep_seconds: 30,
            max_seconds: 120,
            transcript: null,
            speech_attempt_id: null,
          },
        }}
        editable
        answers={{}}
        onAnswer={vi.fn()}
        text=""
        onText={vi.fn()}
        onAttempt={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole("list", { name: "Cards" })).getAllByRole("listitem"),
    ).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Speaking page" })).toHaveAttribute(
      "href",
      "/speaking",
    );
  });
});

describe("ResultView", () => {
  const attempt = {
    id: "att",
    mode: "mock",
    status: "completed",
    paper_id: "p1",
    paper_title: "Goethe-style A1 practice paper 1",
    blueprint_id: "goethe_a1",
    short_name: "Goethe A1",
    modules: ["hoeren", "schreiben"],
    part_key: null,
    created_at: "2026-12-04T10:00:00Z",
    completed_at: "2026-12-04T11:00:00Z",
    server_now: "2026-12-04T11:00:00Z",
    blocks: [],
    notes: [],
    result: {
      label: "practice_estimate",
      counts_for_readiness: true,
      notes: ["Practice estimate: from DeutschAI's own papers.", "DeutschAI is independent."],
      pass_rules: [],
      modules: {
        hoeren: {
          title: "Hören",
          points: 20,
          max: 25,
          percent: 80,
          complete: true,
          parts: { h1: { points: 6, max: 6, status: "scored", detail: null } },
        },
        schreiben: {
          title: "Schreiben",
          points: 8.3,
          max: 25,
          percent: 33,
          complete: false,
          parts: {
            s1: { points: 5, max: 5, status: "scored", detail: null },
            s2: { points: 0, max: 10, status: "unavailable", detail: "AI unavailable" },
          },
        },
      },
    },
  } as unknown as ExamAttempt;

  it("shows per-module scores, the notes, and offers to score a failed text again", async () => {
    rescore.mockResolvedValue(attempt);
    const onAttempt = vi.fn();
    const { container } = render(<ResultView attempt={attempt} onAttempt={onAttempt} />);
    expect(screen.getByText("Practice estimate")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText(/so far: a part still needs its score/)).toBeInTheDocument();
    expect(screen.getByText("DeutschAI is independent.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Score again" }));
    expect(rescore).toHaveBeenCalledWith("att");
    expect(onAttempt).toHaveBeenCalled();
    expect(await axeViolations(container)).toEqual([]);
  });
});
