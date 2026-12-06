// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ResultView } from "@/components/exams/result-view";
import { ExamCountdown } from "@/components/motivation/exam-countdown";
import { LiveWaveform, levelOf } from "@/components/speech/live-waveform";
import { useRecorder } from "@/components/speech/use-recorder";
import { AskTutor } from "@/components/tutor/ask-tutor";
import { RolePlay } from "@/components/tutor/role-play";
import type { ServerEvent } from "@/lib/api/client";
import {
  tutorKeys,
  type Conversation,
  type ExamAttempt,
  type ExamPlan,
  type TutorMessage,
} from "@/lib/api/queries";
import { axeViolations } from "@/test/axe";

/** Animation stage 8: tutor presence and entrances, the live waveform, the exam countdown and
 * the results transition. */

const runTool = vi.fn();
const playCue = vi.fn();
let script: ServerEvent[] = [];
let streamGate: Promise<void> = Promise.resolve();

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/feedback", () => ({ playCue: (...args: unknown[]) => playCue(...args) }));
vi.mock("@/components/insights/recommendations", () => ({ Recommendations: () => null }));
vi.mock("@/lib/api/client", () => ({
  browserApi: vi.fn(),
  // Sends the first event, waits for the test to open the gate, then sends the rest.
  browserEventStream: async (_path: string, _body: unknown, onEvent: (e: ServerEvent) => void) => {
    const [first, ...rest] = script;
    if (first) onEvent(first);
    await streamGate;
    for (const event of rest) onEvent(event);
  },
}));
vi.mock("@/lib/api/queries", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/queries")>()),
  useTeachingContext: () => ({
    data: { level: "A2", level_is_known: true, explanation_language: "en" },
  }),
  useExamReadiness: () => ({ data: { modules: [] } }),
  runTool: (...args: unknown[]) => runTool(...args),
}));

function reducedMotion(on: boolean) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: on && query.includes("reduce"),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

beforeEach(() => {
  localStorage.clear();
  playCue.mockReset();
  runTool.mockReset();
  reducedMotion(false);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => vi.unstubAllGlobals());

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

function withQuery(ui: ReactElement) {
  return render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

// ---------------------------------------------------------------- the live waveform

/** An analyser that returns a steady half-loud signal and counts its reads. */
function fakeAnalyser() {
  return {
    fftSize: 32,
    getFloatTimeDomainData: vi.fn((samples: Float32Array) => samples.fill(0.25)),
    disconnect: vi.fn(),
  } as unknown as AnalyserNode & { getFloatTimeDomainData: ReturnType<typeof vi.fn> };
}

function fakeCanvas() {
  const context = {
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fill: vi.fn(),
    fillStyle: "",
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
  return context;
}

/** requestAnimationFrame run by hand, one frame per call of `step`. */
function manualFrames() {
  let queue: FrameRequestCallback[] = [];
  const cancelled = new Set<number>();
  let next = 0;
  const ids = new Map<FrameRequestCallback, number>();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    next += 1;
    ids.set(callback, next);
    queue.push(callback);
    return next;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => cancelled.add(id));
  return {
    step(count = 1) {
      for (let i = 0; i < count; i++) {
        const run = queue.filter((cb) => !cancelled.has(ids.get(cb)!));
        queue = [];
        act(() => run.forEach((cb) => cb(performance.now())));
      }
    },
    pending: () => queue.filter((cb) => !cancelled.has(ids.get(cb)!)).length,
  };
}

describe("LiveWaveform", () => {
  it("measures loudness from the samples", () => {
    expect(levelOf(new Float32Array([0, 0.1, -0.3]))).toBeCloseTo(0.6);
    expect(levelOf(new Float32Array([0.9]))).toBe(1);
  });

  it("draws from the analyser it is given and never opens the microphone", () => {
    const getUserMedia = vi.fn();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    const frames = manualFrames();
    const context = fakeCanvas();
    const analyser = fakeAnalyser();
    const { container, rerender, unmount } = render(<LiveWaveform analyser={analyser} />);

    frames.step(6);
    expect(analyser.getFloatTimeDomainData).toHaveBeenCalledTimes(6);
    expect(context.roundRect).toHaveBeenCalled();
    expect(getUserMedia).not.toHaveBeenCalled();
    // The picture is hidden; its text equivalent is not.
    expect(container.querySelector("canvas")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Listening…")).toHaveClass("sr-only");

    // Recording stopped: the analyser goes and the loop ends.
    rerender(<LiveWaveform analyser={null} />);
    expect(frames.pending()).toBe(0);
    const reads = analyser.getFloatTimeDomainData.mock.calls.length;
    frames.step(3);
    expect(analyser.getFloatTimeDomainData).toHaveBeenCalledTimes(reads);

    // And on unmount while running.
    rerender(<LiveWaveform analyser={analyser} />);
    frames.step(1);
    unmount();
    expect(frames.pending()).toBe(0);
  });

  it("draws nothing without an analyser", () => {
    const frames = manualFrames();
    render(<LiveWaveform analyser={null} />);
    expect(frames.pending()).toBe(0);
  });

  it("is a still level bar under reduced motion, with no drawing loop", () => {
    reducedMotion(true);
    // Only the interval is faked: faking requestAnimationFrame here would outlive the test.
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const frames = manualFrames();
    const analyser = fakeAnalyser();
    const { container, unmount } = render(<LiveWaveform analyser={analyser} />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(frames.pending()).toBe(0);
    expect(container.querySelector("[data-level]")).toHaveAttribute("data-level", "0.5");
    // The bar changes a few times a second at most.
    act(() => vi.advanceTimersByTime(300));
    expect(analyser.getFloatTimeDomainData).toHaveBeenCalledTimes(2);
    unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(analyser.getFloatTimeDomainData).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("useRecorder's analyser", () => {
  class FakeRecorder {
    static isTypeSupported = () => true;
    state: "inactive" | "recording" = "inactive";
    mimeType = "audio/webm";
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.onstop?.();
    }
  }

  function audioGraph() {
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    const analyser = {
      fftSize: 0,
      getFloatTimeDomainData: vi.fn(),
      disconnect: vi.fn(),
    };
    const close = vi.fn(async () => undefined);
    const created: unknown[] = [];
    vi.stubGlobal(
      "AudioContext",
      class {
        constructor() {
          created.push(this);
        }
        createAnalyser = () => analyser;
        createMediaStreamSource = vi.fn(() => source);
        close = close;
      },
    );
    return { source, analyser, close, created };
  }

  function microphone() {
    const track = { stop: vi.fn() };
    const stream = { getTracks: () => [track] };
    const getUserMedia = vi.fn(async () => stream);
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    return { getUserMedia, stream, track };
  }

  beforeEach(() => {
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL: () => "blob:take", revokeObjectURL: () => undefined }),
    );
    manualFrames();
  });

  it("reads the recording's own stream and disconnects when recording stops", async () => {
    const graph = audioGraph();
    const mic = microphone();
    const { result } = renderHook(() => useRecorder({ maxSeconds: 20 }));
    expect(result.current.analyser).toBeNull();
    expect(graph.created).toHaveLength(0);

    await act(() => result.current.start());
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
    expect(result.current.analyser).toBe(graph.analyser);
    expect(graph.source.connect).toHaveBeenCalledWith(graph.analyser);

    act(() => result.current.stop());
    expect(result.current.analyser).toBeNull();
    expect(graph.source.disconnect).toHaveBeenCalled();
    expect(graph.analyser.disconnect).toHaveBeenCalled();
    expect(graph.close).toHaveBeenCalled();
    expect(mic.track.stop).toHaveBeenCalled();
    // Only the learner's press opened the microphone.
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("disconnects when the component goes while recording", async () => {
    const graph = audioGraph();
    microphone();
    const { result, unmount } = renderHook(() => useRecorder({ maxSeconds: 20 }));
    await act(() => result.current.start());
    unmount();
    expect(graph.source.disconnect).toHaveBeenCalled();
    expect(graph.analyser.disconnect).toHaveBeenCalled();
    expect(graph.close).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------- the tutor

const conversation: Conversation = {
  id: "c1",
  mode: "role_play",
  title: "Restaurant",
  scenario_code: "restaurant",
  status: "active",
  created_at: "2026-12-04T10:00:00Z",
  last_message_at: null,
} as Conversation;

function LiveRolePlay({ initial }: { initial: TutorMessage[] }) {
  const messages = useQuery({
    queryKey: tutorKeys.messages("c1"),
    queryFn: () => initial,
    initialData: initial,
    staleTime: Infinity,
  });
  return <RolePlay conversation={conversation} messages={messages.data} scenario={undefined} />;
}

describe("RolePlay motion", () => {
  it("shows the tutor present while it writes, raises new turns once, and keeps the announcement", async () => {
    const user = userEvent.setup();
    let open!: () => void;
    streamGate = new Promise((resolve) => (open = resolve));
    const history = message({ id: "o", content: "Guten Tag!" });
    script = [
      { event: "message", data: message({ id: "u1", role: "user", content: "Ein Wasser." }) },
      { event: "delta", data: { text: "Gern. " } },
      { event: "delta", data: { text: "Mit Eis?" } },
      { event: "reply", data: message({ id: "a1", content: "Gern. Mit Eis?" }) },
      { event: "done", data: {} },
    ];
    const { container } = withQuery(<LiveRolePlay initial={[history]} />);
    // The history loaded with the page does not move.
    expect(screen.getByText("Guten Tag!").closest("li")).not.toHaveClass(
      "motion-safe:animate-enter",
    );

    await user.type(screen.getByLabelText("Your message in German"), "Ein Wasser.{Enter}");
    // Before the first word: the typing indicator and the avatar's halo.
    const bubble = await waitFor(() => container.querySelector("[data-streaming]")!);
    expect(bubble).toHaveClass("motion-safe:animate-enter");
    expect(bubble.querySelector("[data-typing]")).toHaveTextContent("Writing…");
    expect(bubble.querySelector("[data-thinking]")).not.toBeNull();
    // The learner's own new message rises once.
    expect(screen.getByText("Ein Wasser.").closest("li")).toHaveClass("motion-safe:animate-enter");

    await act(async () => open());
    // The finished reply takes the streamed bubble's place without rising again.
    await waitFor(() => expect(container.querySelector("[data-streaming]")).toBeNull());
    const reply = screen.getByText("Gern. Mit Eis?", { selector: "li p" });
    expect(reply.closest("li")).not.toHaveClass("motion-safe:animate-enter");
    // The screen-reader announcement is unchanged: the whole reply, once.
    expect(container.querySelector("[aria-live='polite']")).toHaveTextContent("Gern. Mit Eis?");
    expect(container.querySelector("[data-thinking]")).toBeNull();
    expect(await axeViolations(container)).toEqual([]);
    streamGate = Promise.resolve();
  });
});

function LiveAsk({ initial }: { initial: TutorMessage[] }) {
  const messages = useQuery({
    queryKey: tutorKeys.messages("q1"),
    queryFn: () => initial,
    initialData: initial,
    staleTime: Infinity,
  });
  return <AskTutor conversationId="q1" messages={messages.data} />;
}

describe("AskTutor motion", () => {
  it("shows the tutor thinking outside the live region, then raises the new answer", async () => {
    const user = userEvent.setup();
    let resolve!: (value: unknown) => void;
    runTool.mockReturnValue(new Promise((r) => (resolve = r)));
    const old = message({ id: "r0", role: "user", kind: "translation", content: "Old question" });
    const { container } = withQuery(<LiveAsk initial={[old]} />);
    await user.type(screen.getByLabelText(/Your German sentence/), "Ich gehe.");
    await user.click(screen.getByRole("button", { name: "Check" }));

    const pending = container.querySelector("[data-pending]")!;
    expect(pending).toHaveTextContent("The tutor is thinking…");
    expect(pending.closest("[aria-live]")).toBeNull();
    const live = container.querySelector("[aria-live='polite']")!;
    expect(live).not.toContainElement(pending as HTMLElement);

    await act(async () =>
      resolve({
        conversation: { ...conversation, id: "q1", mode: "qa", scenario_code: null },
        request: message({ id: "r1", role: "user", kind: "correction", content: "Ich gehe." }),
        answer: message({
          id: "a1",
          kind: "correction",
          reply_to_id: "r1",
          correction: {
            is_correct: true,
            corrected: "Ich gehe.",
            errors: [],
            explanation: "",
            examples: [],
            exercises: [],
          },
        }),
      }),
    );
    await waitFor(() => expect(container.querySelector("[data-pending]")).toBeNull());
    // The new answer rises into the live region; the stored one stays still.
    const fresh = screen.getByText("Ich gehe.", { selector: "header p" }).closest("article")!;
    expect(fresh).toHaveClass("motion-safe:animate-enter");
    expect(live).toContainElement(fresh);
    expect(screen.getByText("Old question").closest("article")).not.toHaveClass(
      "motion-safe:animate-enter",
    );
  });
});

// ---------------------------------------------------------------- exams

const plan = {
  blueprint_id: "goethe_b1",
  days_left: 21,
  exam_date: "2026-12-28",
  focus_modules: [],
  phase: "sprint",
  short_name: "Goethe B1",
  suggested_blueprint_id: null,
} as ExamPlan;

describe("ExamCountdown", () => {
  it("counts the days up and fills the phase track the first time, then shows them still", async () => {
    const { container, unmount } = withQuery(<ExamCountdown plan={plan} />);
    const figure = () => container.querySelector("[data-days]")!;
    expect(Number(figure().getAttribute("data-days"))).toBeLessThan(21);
    await waitFor(() => expect(figure()).toHaveAttribute("data-days", "21"));
    expect(figure()).toHaveAttribute("aria-hidden", "true");
    // The heading carries the days for screen readers.
    expect(screen.getByRole("heading", { name: "Goethe B1 in 21 days" })).toBeInTheDocument();
    expect(screen.getByText("Phase 2 of 3: exam sprint.")).toHaveClass("sr-only");
    const fills = container.querySelectorAll("[data-phase-fill]");
    expect(fills).toHaveLength(2);
    fills.forEach((fill) => expect(fill).toHaveClass("motion-safe:animate-fill-bar"));
    expect(await axeViolations(container)).toEqual([]);
    unmount();

    // The next visit: at once, nothing filling.
    const again = withQuery(<ExamCountdown plan={plan} />).container;
    expect(again.querySelector("[data-days]")).toHaveAttribute("data-days", "21");
    again
      .querySelectorAll("[data-phase-fill]")
      .forEach((fill) => expect(fill).not.toHaveClass("motion-safe:animate-fill-bar"));
  });

  it("shows the final figure at once under reduced motion", () => {
    reducedMotion(true);
    const { container } = withQuery(<ExamCountdown plan={plan} />);
    expect(container.querySelector("[data-days]")).toHaveAttribute("data-days", "21");
  });
});

function attemptWith(passed: boolean[]): ExamAttempt {
  return {
    id: "att",
    mode: "mock",
    status: "completed",
    blocks: [],
    result: {
      label: "practice_estimate",
      counts_for_readiness: true,
      notes: [],
      pass_rules: passed.map((ok, i) => ({
        title: `Rule ${i + 1}`,
        percent: ok ? 70 : 40,
        min_percent: 60,
        passed: ok,
      })),
      modules: {
        hoeren: {
          title: "Hören",
          points: 18,
          max: 25,
          percent: 72,
          complete: true,
          parts: { h1: { points: 18, max: 25, status: "scored", detail: null } },
        },
        lesen: {
          title: "Lesen",
          points: 20,
          max: 25,
          percent: 80,
          complete: true,
          parts: { l1: { points: 20, max: 25, status: "scored", detail: null } },
        },
      },
    },
  } as unknown as ExamAttempt;
}

describe("ResultView transition", () => {
  it("counts each score up, fills its bar and celebrates once when every pass mark was met", async () => {
    const attempt = attemptWith([true, true]);
    const { container, rerender } = render(
      <ResultView attempt={attempt} onAttempt={vi.fn()} fresh />,
    );
    expect(screen.queryByText("72%")).toBeNull();
    await waitFor(() => expect(screen.getByText("72%")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText("80%")).toBeInTheDocument());
    const bars = container.querySelectorAll("[data-fill]");
    expect(bars).toHaveLength(2);
    bars.forEach((bar) => expect(bar).toHaveClass("motion-safe:animate-fill-bar"));
    expect(container.querySelectorAll("[data-celebration]")).toHaveLength(1);
    expect(playCue).toHaveBeenCalledTimes(1);
    expect(playCue).toHaveBeenCalledWith("levelUp");
    // A re-render (a rescore, say) does not play it again.
    rerender(<ResultView attempt={{ ...attempt }} onAttempt={vi.fn()} fresh />);
    expect(playCue).toHaveBeenCalledTimes(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it("does not celebrate when a pass mark was missed", () => {
    render(<ResultView attempt={attemptWith([true, false])} onAttempt={vi.fn()} fresh />);
    expect(document.querySelector("[data-celebration]")).toBeNull();
    expect(playCue).not.toHaveBeenCalled();
  });

  it("shows a result opened later still: final scores, no fill, no celebration, no sound", () => {
    const { container } = render(
      <ResultView attempt={attemptWith([true, true])} onAttempt={vi.fn()} />,
    );
    expect(screen.getByText("72%")).toBeInTheDocument();
    container
      .querySelectorAll("[data-fill]")
      .forEach((bar) => expect(bar).not.toHaveClass("motion-safe:animate-fill-bar"));
    expect(container.querySelector("[data-celebration]")).toBeNull();
    expect(playCue).not.toHaveBeenCalled();
  });

  it("shows the final scores at once under reduced motion", () => {
    reducedMotion(true);
    render(<ResultView attempt={attemptWith([true, true])} onAttempt={vi.fn()} fresh />);
    expect(screen.getByText("72%")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
  });
});
