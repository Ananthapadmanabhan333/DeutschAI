// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConsentPanel } from "@/components/speech/consent-panel";
import { Recorder } from "@/components/speech/recorder";
import { SentenceResult } from "@/components/speech/sentence-result";
import { TaskResult } from "@/components/speech/task-result";
import { recorderErrorKind } from "@/components/speech/use-recorder";
import { VoiceInput } from "@/components/speech/voice-input";
import type { SpeechAttempt, SpeechConsent } from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

const transcribe = vi.fn();
const putConsent = vi.fn();

vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  transcribeVoiceTurn: (...args: unknown[]) => transcribe(...args),
  useSetSpeechConsent: () => ({
    mutate: putConsent,
    isPending: false,
    isError: false,
    error: null,
  }),
}));

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

/** A stand-in for the browser's MediaRecorder: records one chunk, stops on request. */
class FakeRecorder {
  static isTypeSupported = (type: string) => type.startsWith("audio/webm");
  state: "inactive" | "recording" = "inactive";
  mimeType = "audio/webm;codecs=opus";
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["sound"], { type: this.mimeType }) });
    this.onstop?.();
  }
}

function microphone(result: "ok" | DOMException) {
  const track = { stop: vi.fn() };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn(async () => {
        if (result !== "ok") throw result;
        return { getTracks: () => [track] };
      }),
    },
  });
  return track;
}

beforeEach(() => {
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal(
    "URL",
    Object.assign(URL, { createObjectURL: () => "blob:take", revokeObjectURL: () => undefined }),
  );
  transcribe.mockReset();
  putConsent.mockReset();
});

afterEach(() => vi.unstubAllGlobals());

describe("Recorder", () => {
  it("explains a blocked microphone", async () => {
    microphone(new DOMException("denied", "NotAllowedError"));
    render(<Recorder maxSeconds={20} onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Record" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Microphone access is blocked");
  });

  it("says when the browser can't record at all", async () => {
    vi.stubGlobal("MediaRecorder", undefined);
    render(<Recorder maxSeconds={20} onSubmit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Record" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("can't record audio");
  });

  it("records, lets the learner listen, and sends the take", async () => {
    const track = microphone("ok");
    const onSubmit = vi.fn();
    render(<Recorder maxSeconds={20} onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole("button", { name: "Record" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop" }));
    expect(track.stop).toHaveBeenCalled(); // the microphone is released
    expect(screen.getByLabelText("Your recording")).toHaveAttribute("src", "blob:take");
    expect(screen.getByText(/Not sent yet/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Check my recording" }));
    const [blob] = onSubmit.mock.calls[0] as [Blob];
    expect(blob.type).toBe("audio/webm;codecs=opus");
    expect(screen.getByRole("button", { name: "Record again" })).toBeInTheDocument();
  });

  it("can send the take as soon as recording stops", async () => {
    microphone("ok");
    const onSubmit = vi.fn();
    render(<Recorder maxSeconds={20} onSubmit={onSubmit} autoSubmit />);
    await userEvent.click(screen.getByRole("button", { name: "Record" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Check my recording" })).toBeNull();
    expect(screen.queryByText(/Not sent yet/)).toBeNull();
  });

  it("maps browser errors to what the learner can do", () => {
    expect(recorderErrorKind(new DOMException("x", "NotFoundError"))).toBe("no_device");
    expect(recorderErrorKind(new DOMException("x", "NotReadableError"))).toBe("in_use");
    expect(recorderErrorKind(new Error("boom"))).toBe("failed");
  });
});

const base: SpeechAttempt = {
  id: "a1",
  created_at: "2026-12-04T10:00:00Z",
  kind: "pronunciation",
  item_id: "sound_ue#0",
  title: "ü and u",
  level: "A1",
  target_text: "Die Tür ist offen.",
  transcript: "Die Tour ist offen.",
  outcome: "scored",
  hint: null,
  clarity_percent: 75,
  words: [
    { word: "Die", status: "clear", heard: "Die", probability: 0.9 },
    { word: "Tür", status: "different", heard: "Tour", probability: 0.8 },
    { word: "ist", status: "unsure", heard: "ist", probability: 0.3 },
    { word: "offen", status: "missing", heard: null, probability: null },
  ],
  extra_words: [],
  unsure_words: [],
  fluency: {
    words: 4,
    speaking_seconds: 2,
    words_per_minute: 120,
    pauses: 0,
    longest_pause_seconds: 0,
  },
  feedback: null,
  feedback_status: "not_requested",
  note: "Clarity is a practice estimate, not a pronunciation grade.",
  stt_model: "faster-whisper:small",
  feedback_model: null,
  has_recording: false,
  recording_expires_at: null,
};

describe("SentenceResult", () => {
  it("shows how each word was heard, in words a screen reader announces too", async () => {
    const { container } = render(<SentenceResult attempt={base} />);
    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText(/was heard as/)).toHaveTextContent("Tür was heard as Tour");
    expect(screen.getByText(/wasn't heard/)).toHaveTextContent("offen wasn't heard");
    expect(screen.getByText(": the recogniser wasn't sure: not counted")).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });

  it("asks for a repeat instead of a score", () => {
    render(
      <SentenceResult
        attempt={{
          ...base,
          outcome: "repeat",
          clarity_percent: null,
          hint: "Please try once more.",
        }}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Please try once more.");
    expect(screen.queryByText(/%/)).toBeNull();
  });
});

describe("TaskResult", () => {
  it("marks unclear words and shows the feedback", async () => {
    const attempt: SpeechAttempt = {
      ...base,
      kind: "task",
      target_text: null,
      words: null,
      clarity_percent: null,
      transcript: "Ich heiße Ravi und wohne in Bangalore.",
      unsure_words: ["Bangalore"],
      feedback_status: "ready",
      feedback_model: "gemini-3.8-flash",
      feedback: {
        summary: "A clear introduction.",
        content_points: [{ point: "Name", status: "covered", note: "Clear." }],
        corrections: [
          {
            category: "verb_position",
            wrong: "ich gern spiele",
            right: "ich spiele gern",
            explanation: "Verb second.",
          },
        ],
        vocabulary: [],
        strengths: ["Clear pronunciation"],
        improvements: [],
        better_version: "Ich heiße Ravi.",
      },
    };
    const { container } = withQuery(<TaskResult attempt={attempt} />);
    expect(screen.getByTitle("The recogniser wasn't sure of this word")).toHaveTextContent(
      "Bangalore",
    );
    expect(screen.getByText("Covered")).toBeInTheDocument();
    expect(screen.getByText("ich spiele gern")).toBeInTheDocument();
    expect(screen.getByText(/miss small grammar errors/)).toBeInTheDocument();
    expect(await axeViolations(container)).toEqual([]);
  });
});

describe("ConsentPanel", () => {
  const consent: SpeechConsent = {
    processing: false,
    keep_recordings: false,
    version: null,
    current_version: 1,
    retention_days: 30,
    text: ["Your voice is processed on DeutschAI's server."],
    updated_at: null,
  };

  it("asks before recording, with keeping recordings as a separate choice", async () => {
    const { container } = withQuery(<ConsentPanel consent={consent} />);
    await userEvent.click(screen.getByLabelText(/Keep my recordings for 30 days/));
    await userEvent.click(screen.getByRole("button", { name: "Allow voice processing" }));
    expect(putConsent).toHaveBeenCalledWith({ processing: true, keep_recordings: false });
    expect(await axeViolations(container)).toEqual([]);
  });

  it("lets the learner withdraw", async () => {
    withQuery(
      <ConsentPanel
        consent={{ ...consent, processing: true, keep_recordings: true, version: 1 }}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Withdraw consent/ }));
    expect(putConsent).toHaveBeenCalledWith({ processing: false, keep_recordings: false });
  });
});

describe("VoiceInput", () => {
  it("puts what was said into the message box and names unclear words", async () => {
    microphone("ok");
    transcribe.mockResolvedValue({
      transcript: "Ich möchte einen Kaffee.",
      marked: "Ich [?möchte] einen Kaffee.",
      unsure_words: ["möchte"],
      outcome: "scored",
      hint: null,
      duration_seconds: 2,
    });
    const onText = vi.fn();
    render(<VoiceInput onText={onText} />);
    await userEvent.click(screen.getByRole("button", { name: "Speak your message" }));
    await userEvent.click(await screen.findByRole("button", { name: "Stop recording" }));
    await waitFor(() =>
      expect(onText).toHaveBeenCalledWith("Ich möchte einen Kaffee.", ["möchte"]),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("wasn't sure of: möchte");
  });

  it("asks again when nothing was heard", async () => {
    microphone("ok");
    transcribe.mockResolvedValue({
      transcript: "",
      marked: "",
      unsure_words: [],
      outcome: "no_speech",
      hint: "No speech was heard.",
      duration_seconds: 1,
    });
    const onText = vi.fn();
    render(<VoiceInput onText={onText} />);
    await userEvent.click(screen.getByRole("button", { name: "Speak your message" }));
    await act(async () => {
      await userEvent.click(await screen.findByRole("button", { name: "Stop recording" }));
    });
    expect(await screen.findByRole("status")).toHaveTextContent("No speech was heard.");
    expect(onText).not.toHaveBeenCalled();
  });
});
