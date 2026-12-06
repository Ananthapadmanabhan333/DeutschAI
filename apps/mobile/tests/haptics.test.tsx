import { render } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";

import { readSettings, updateSettings } from "@/lib/app-settings";
import {
  LEVEL_UP_WINDOW_MS,
  LevelUpHaptic,
  hapticsAllowed,
  levelRose,
  playHaptic,
  resetHapticsForTests,
} from "@/lib/haptics";

/** Animation stage 9: haptics answer the learner's own actions and can be turned off. */

let mockLevel: number | undefined = 3;
jest.mock("@/lib/queries", () => ({
  useMotivation: () => ({
    data: mockLevel === undefined ? undefined : { level: { level: mockLevel } },
  }),
}));

const impact = jest.mocked(Haptics.impactAsync);
const notify = jest.mocked(Haptics.notificationAsync);

beforeEach(() => {
  impact.mockClear();
  notify.mockClear();
  resetHapticsForTests();
  updateSettings({ haptics: true });
});

describe("haptics", () => {
  it("are on by default and play a cue for each kind of answer", () => {
    expect(readSettings().haptics).toBe(true);
    expect(playHaptic("correct")).toBe(true);
    expect(notify).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Success);
    playHaptic("wrong");
    expect(notify).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Warning);
    playHaptic("graded");
    expect(impact).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it("are skipped when turned off in Settings", () => {
    updateSettings({ haptics: false });
    expect(playHaptic("correct")).toBe(false);
    expect(playHaptic("graded")).toBe(false);
    expect(playHaptic("levelUp")).toBe(false);
    expect(impact).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it("are skipped in the web build", () => {
    expect(hapticsAllowed({ haptics: true }, "web")).toBe(false);
    expect(hapticsAllowed({ haptics: true }, "ios")).toBe(true);
    expect(hapticsAllowed({ haptics: false }, "android")).toBe(false);
  });

  it("only buzz for a new level right after the learner's own action", () => {
    expect(playHaptic("levelUp", 1_000)).toBe(false);
    playHaptic("correct", 10_000);
    expect(playHaptic("levelUp", 12_000)).toBe(true);
    expect(playHaptic("levelUp", 10_000 + LEVEL_UP_WINDOW_MS + 1)).toBe(false);
  });

  it("notice a level rise only between two readings", () => {
    expect(levelRose(undefined, 4)).toBe(false);
    expect(levelRose(3, 3)).toBe(false);
    expect(levelRose(3, 4)).toBe(true);
    expect(levelRose(4, 3)).toBe(false);
  });
});

describe("LevelUpHaptic", () => {
  it("is silent when the app opens, and buzzes when the server's level rises after an answer", async () => {
    mockLevel = 3;
    const view = await render(<LevelUpHaptic />);
    expect(notify).not.toHaveBeenCalled();

    playHaptic("correct");
    notify.mockClear();
    mockLevel = 4;
    await view.rerender(<LevelUpHaptic />);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledWith(Haptics.NotificationFeedbackType.Success);
  });

  it("stays silent for a level reached elsewhere, with no answer here", async () => {
    mockLevel = 5;
    const view = await render(<LevelUpHaptic />);
    mockLevel = 6;
    await view.rerender(<LevelUpHaptic />);
    expect(notify).not.toHaveBeenCalled();
  });
});
