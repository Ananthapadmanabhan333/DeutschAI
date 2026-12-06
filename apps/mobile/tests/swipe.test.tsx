import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, screen, userEvent } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import type { ReactElement } from "react";

import ReviewScreen from "@/app/review";
import { SWIPE, swipeGrade, swipeProgress, swipeThreshold, swipeTilt } from "@/lib/swipe";

import { renderWithProviders } from "./render";

/** Animation stage 9: grading a flashcard by swiping it. */

const mockAnswerCard = jest.fn();
let mockQueue: unknown[] = [];

const word = (id: string, lemma: string, meaning: string) => ({
  id,
  lemma,
  article: "der",
  plural: null,
  part_of_speech: "noun",
  translations: { en: meaning },
  example_de: null,
  example_translations: {},
});

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), navigate: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/lib/auth", () => ({ useAuth: () => ({ session: { user: { id: "u1" } } }) }));
jest.mock("@/lib/offline/sync", () => ({
  useSync: () => ({ online: true, pendingCount: 0, record: jest.fn() }),
  useOffline: () => false,
}));
jest.mock("@/lib/queries", () => ({
  useReviewStats: () => ({
    data: { due_now: 2, due_today: 2, reviewed_today: 0, total_cards: 2 },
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

interface PanConfig {
  enabled: boolean;
  onUpdate: (e: { translationX: number }) => void;
  onDeactivate: (e: { translationX: number; velocityX: number; canceled: boolean }) => void;
}
const gestures = (
  jest.requireMock("react-native-gesture-handler") as { __gestures: { lastPan: PanConfig } }
).__gestures;
const motion = (jest.requireMock("react-native-reanimated") as { __motion: { reduce: boolean } })
  .__motion;

/** Drags the review card and lets go. */
async function release(translationX: number, velocityX = 0) {
  await act(async () => {
    gestures.lastPan.onUpdate({ translationX });
    gestures.lastPan.onDeactivate({ translationX, velocityX, canceled: false });
  });
}

function renderReview(ui: ReactElement = <ReviewScreen />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithProviders(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("swipe threshold", () => {
  it("grades past 35% of the card's width, and never under 96 points", () => {
    expect(swipeThreshold(400)).toBe(140);
    expect(swipeThreshold(200)).toBe(SWIPE.minDistance);
    expect(swipeGrade(139, 0, 400)).toBeNull();
    expect(swipeGrade(140, 0, 400)).toBe("good");
    expect(swipeGrade(-140, 0, 400)).toBe("again");
    expect(swipeGrade(95, 0, 200)).toBeNull();
  });

  it("grades a quick flick from a shorter distance, but only in the direction it moved", () => {
    expect(swipeGrade(60, 1200, 400)).toBe("good");
    expect(swipeGrade(-60, -1200, 400)).toBe("again");
    // Too short, too slow, or flicked back against the drag: the card snaps back.
    expect(swipeGrade(30, 2000, 400)).toBeNull();
    expect(swipeGrade(60, 500, 400)).toBeNull();
    expect(swipeGrade(60, -1200, 400)).toBeNull();
  });

  it("shows how close a drag is to grading, and tilts up to 8 degrees", () => {
    expect(swipeProgress(70, 400)).toBe(0.5);
    expect(swipeProgress(-500, 400)).toBe(-1);
    expect(swipeTilt(140, 400)).toBe(8);
    expect(swipeTilt(0, 400)).toBe(0);
  });
});

describe("swiping a review card", () => {
  beforeEach(() => {
    mockAnswerCard.mockReset().mockResolvedValue({ card: {}, correct: null });
    jest.mocked(Haptics.impactAsync).mockClear();
    motion.reduce = false;
    mockQueue = [
      { id: "c1", kind: "meaning", word: word("w1", "Herr", "Mr; gentleman") },
      { id: "c2", kind: "meaning", word: word("w2", "Zug", "train") },
    ];
  });

  it("only swipes once the meaning is shown", async () => {
    const user = userEvent.setup();
    await renderReview();
    expect(gestures.lastPan.enabled).toBe(false);
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    expect(gestures.lastPan.enabled).toBe(true);
    expect(screen.getByText("Or swipe the card: right for Good, left for Again.")).toBeTruthy();
  });

  it("snaps back under the threshold and saves nothing", async () => {
    const user = userEvent.setup();
    await renderReview();
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    await release(80);
    await release(-80, -300);
    expect(mockAnswerCard).not.toHaveBeenCalled();
    expect(screen.getByText("Card 1 of 2")).toBeTruthy();
  });

  it("grades right as Good and left as Again, with the same call as the buttons", async () => {
    const user = userEvent.setup();
    await renderReview();
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    await release(200);
    expect(mockAnswerCard).toHaveBeenLastCalledWith("c1", { rating: "good" });
    expect(await screen.findByText("Card 2 of 2")).toBeTruthy();

    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    await release(-200);
    expect(mockAnswerCard).toHaveBeenLastCalledWith("c2", { rating: "again" });
    expect(await screen.findByText("Done for now")).toBeTruthy();
    // One light tap per graded card.
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });

  it("keeps the card when saving fails, so it can be graded again", async () => {
    mockAnswerCard.mockRejectedValueOnce(new Error("The server is busy."));
    const user = userEvent.setup();
    await renderReview();
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    await release(200);
    expect(await screen.findByText("The server is busy.")).toBeTruthy();
    expect(screen.getByText("Card 1 of 2")).toBeTruthy();
    expect(gestures.lastPan.enabled).toBe(true);
  });

  it("still grades under Reduce Motion, without the fly-away", async () => {
    motion.reduce = true;
    const user = userEvent.setup();
    await renderReview();
    await user.press(screen.getByRole("button", { name: "Show meaning" }));
    await release(200);
    expect(mockAnswerCard).toHaveBeenCalledWith("c1", { rating: "good" });
    expect(await screen.findByText("Card 2 of 2")).toBeTruthy();
  });
});
