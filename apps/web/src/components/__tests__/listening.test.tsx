// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ListeningPage from "@/app/(app)/listening/page";
import { QuestionInput } from "@/components/learning/question-input";
import { RecordingView } from "@/components/listening/recording-view";
import type { LessonAudio, ListeningLesson, QuestionPublic } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const progress = vi.fn();
const addCards = vi.fn();
let consent: { processing: boolean } = { processing: false };
let lessons: ListeningLesson[] = [];

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  putAudioProgress: (...args: unknown[]) => {
    progress(...args);
    return Promise.resolve({});
  },
  useSpeechConsent: () => ({ isPending: false, data: consent }),
  useAddCards: () => ({ mutate: addCards, isPending: false, isSuccess: false, isError: false }),
  useListeningLessons: () => ({ isPending: false, isError: false, data: lessons }),
  useInsights: () => ({
    data: {
      skills: [
        {
          key: "listening",
          estimate_percent: 72,
          answers: 9,
          explanation: "From checked answers to listening questions.",
        },
      ],
    },
  }),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

const audio: LessonAudio = {
  id: "rec-1",
  title: "Wo kann ich parken?",
  cefr_level: "A1",
  duration_ms: 1600,
  mime: "audio/mpeg",
  url: "/v1/media/audio/rec-1?exp=1&sig=x",
  url_expires_at: "2026-12-04T17:00:00Z",
  transcript: "Wo kann ich parken?",
  segments: [{ start_ms: 0, end_ms: 1550, text: "Wo kann ich parken?" }],
  speakers: ["Speaker A"],
  licence: "CC BY 4.0",
  licence_url: "https://creativecommons.org/licenses/by/4.0/",
  attribution: "Recording by Speaker A on Tatoeba",
  source_url: "https://tatoeba.org/de/sentences/show/1",
  vocabulary: [
    {
      id: "w1",
      lemma: "parken",
      article: null,
      plural: null,
      part_of_speech: "verb",
      cefr_level: "A1",
      translations: { en: "to park" },
      example_de: null,
      example_translations: {},
    },
  ],
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test");
  progress.mockReset();
  addCards.mockReset();
  consent = { processing: false };
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("RecordingView", () => {
  it("keeps the transcript back until the learner has listened, and credits the recording", async () => {
    const { container } = withQuery(<RecordingView audio={audio} />);
    expect(screen.queryByRole("list", { name: "Transcript" })).toBeNull();
    expect(screen.getByText(/opens when you have listened to the end/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute(
      "href",
      audio.licence_url,
    );
    expect(screen.getByText(/Recording by Speaker A on Tatoeba/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: "Show the transcript" }));
    expect(screen.getByRole("list", { name: "Transcript" })).toHaveTextContent(
      "Wo kann ich parken?",
    );
  });

  it("opens the transcript and records progress when the recording ends", async () => {
    const { container } = withQuery(<RecordingView audio={audio} />);
    fireEvent.ended(container.querySelector("audio")!);
    expect(await screen.findByRole("list", { name: "Transcript" })).toBeInTheDocument();
    await waitFor(() =>
      expect(progress).toHaveBeenCalledWith(
        "rec-1",
        expect.objectContaining({ ended: true, duration_ms: 1600, position_ms: 1600 }),
      ),
    );
  });

  it("asks for voice consent before shadowing, and adds the recording's words to reviews", async () => {
    withQuery(<RecordingView audio={audio} transcript="always" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Shadow this sentence: Wo kann ich parken?" }),
    );
    expect(
      screen.getByRole("link", { name: "Allow voice processing on the Speaking page" }),
    ).toHaveAttribute("href", "/speaking");

    await userEvent.click(screen.getByText("Words in this recording (1)"));
    await userEvent.click(screen.getByRole("button", { name: "Add them to my reviews" }));
    expect(addCards).toHaveBeenCalledWith(["w1"]);
  });
});

describe("Dictation", () => {
  const question: QuestionPublic = {
    id: "q1",
    position: 1,
    type: "dictation",
    prompt: "Write what you hear.",
    points: 2,
    payload: {
      audio: { asset_id: "rec-1", start_ms: 0, end_ms: 1600, url: "/v1/media/audio/rec-1?x" },
    },
  };

  it("plays the clip and takes what the learner heard, without autocorrect", async () => {
    const onChange = vi.fn();
    const { container } = render(
      <QuestionInput question={question} value={null} onChange={onChange} disabled={false} />,
    );
    expect(
      screen.getByRole("button", { name: "Play: The recording for this question" }),
    ).toBeInTheDocument();
    const input = screen.getByLabelText("What you heard");
    expect(input).toHaveAttribute("spellcheck", "false");
    expect(input).toHaveAttribute("autocapitalize", "off");
    await userEvent.type(input, "W");
    expect(onChange).toHaveBeenLastCalledWith({ text: "W" });
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("ListeningPage", () => {
  it("groups lessons by level with listening progress and the learner's estimate", async () => {
    lessons = [
      {
        lesson_id: "l1",
        title: "Short questions",
        objective: "I can understand short questions.",
        course_title: "Hören A1",
        cefr_level: "A1",
        estimated_minutes: 10,
        recordings: 5,
        listened: 2,
        duration_ms: 8000,
        progress_percent: 40,
        lesson_status: "in_progress",
      },
      {
        lesson_id: "l2",
        title: "Everyday sentences",
        objective: null,
        course_title: "Hören A2",
        cefr_level: "A2",
        estimated_minutes: 10,
        recordings: 1,
        listened: 1,
        duration_ms: 75_000,
        progress_percent: 100,
        lesson_status: "completed",
      },
    ];
    const { container } = render(<ListeningPage />);
    expect(screen.getByRole("heading", { name: "A1" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Short questions/ })).toHaveAttribute(
      "href",
      "/lessons/l1",
    );
    expect(screen.getByText("Listened to 2 of 5")).toBeInTheDocument();
    expect(screen.getByText(/1 recording, 1 min 15 s/)).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.getByText(/an estimated 72% from 9 answers/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});
