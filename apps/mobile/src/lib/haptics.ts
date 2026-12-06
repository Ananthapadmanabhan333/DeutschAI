import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";

import { readSettings, type AppSettings } from "./app-settings";
import { useMotivation } from "./queries";

/**
 * Haptic feedback (animation stage 9). Only ever a reply to something the learner just did:
 * an answer checked, a flashcard graded, or a new level the server reported right after their
 * work. Nothing buzzes on a timer or on its own. Turned off in Settings ("Vibration"), and
 * skipped in the web build, where there is nothing to vibrate.
 */
export type HapticCue = "correct" | "wrong" | "graded" | "levelUp";

/**
 * A level-up only buzzes this soon after the learner's own action, so a level reached on
 * another device and noticed on a background refresh stays silent.
 */
export const LEVEL_UP_WINDOW_MS = 30_000;

let lastActionAt = Number.NEGATIVE_INFINITY;

export function hapticsAllowed(
  settings: Pick<AppSettings, "haptics">,
  platform: string = Platform.OS,
): boolean {
  return settings.haptics && platform !== "web";
}

/**
 * Plays a cue if haptics are on. Returns whether it played, for tests. `correct`, `wrong` and
 * `graded` mark a learner action; `levelUp` only plays within `LEVEL_UP_WINDOW_MS` of one.
 */
export function playHaptic(cue: HapticCue, now = Date.now()): boolean {
  if (cue === "levelUp") {
    if (now - lastActionAt > LEVEL_UP_WINDOW_MS) return false;
  } else {
    lastActionAt = now;
  }
  if (!hapticsAllowed(readSettings())) return false;
  const done =
    cue === "graded"
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : Haptics.notificationAsync(
          cue === "wrong"
            ? Haptics.NotificationFeedbackType.Warning
            : Haptics.NotificationFeedbackType.Success,
        );
  // A phone without a vibration motor rejects; the feedback is extra, so that's fine.
  void Promise.resolve(done).catch(() => undefined);
  return true;
}

/** For tests: forget the last action. */
export function resetHapticsForTests() {
  lastActionAt = Number.NEGATIVE_INFINITY;
}

/** True when the server's level went up between two readings in this session. */
export function levelRose(previous: number | undefined, next: number | undefined): boolean {
  return previous !== undefined && next !== undefined && next > previous;
}

/**
 * Buzzes once when the learner's level (from `GET /v1/me/motivation`, worked out on the
 * server) rises while the app is open. The first reading only sets the baseline, so opening
 * the app never buzzes. Mounted once, in the tabs layout.
 */
export function LevelUpHaptic() {
  const motivation = useMotivation();
  const level = motivation.data?.level.level;
  const seen = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (level === undefined) return;
    if (levelRose(seen.current, level)) playHaptic("levelUp");
    seen.current = level;
  }, [level]);
  return null;
}
