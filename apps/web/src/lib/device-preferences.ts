import { useCallback, useSyncExternalStore } from "react";

/**
 * Choices that belong to this device rather than the account: how much 3D to draw and whether
 * to play sounds. A phone and a desktop can reasonably differ, so they live in localStorage
 * and are changed in Settings, "Motion and sound".
 */
export type ScenePreference = "auto" | "off" | "low" | "medium" | "high";
export type SoundPreference = "off" | "on";

interface Preferences {
  sceneQuality: ScenePreference;
  sound: SoundPreference;
}

const storageKeys: Record<keyof Preferences, string> = {
  sceneQuality: "deutschai.sceneQuality",
  sound: "deutschai.sound",
};

const allowed: { [K in keyof Preferences]: readonly Preferences[K][] } = {
  sceneQuality: ["auto", "off", "low", "medium", "high"],
  sound: ["off", "on"],
};

/** Sound is off until the learner turns it on; 3D follows the device until they choose. */
export const preferenceDefaults: Preferences = { sceneQuality: "auto", sound: "off" };

const listeners = new Set<() => void>();

export function readPreference<K extends keyof Preferences>(key: K): Preferences[K] {
  try {
    const stored = globalThis.localStorage?.getItem(storageKeys[key]);
    const valid = (allowed[key] as readonly string[]).includes(stored ?? "");
    return valid ? (stored as Preferences[K]) : preferenceDefaults[key];
  } catch {
    return preferenceDefaults[key];
  }
}

export function writePreference<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
  try {
    globalThis.localStorage?.setItem(storageKeys[key], value);
  } catch {
    // Private browsing can refuse storage; the choice then lasts until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Another tab changing the same setting.
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || Object.values(storageKeys).includes(event.key)) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** A device preference and its setter; the server render sees the default. */
export function usePreference<K extends keyof Preferences>(
  key: K,
): [Preferences[K], (value: Preferences[K]) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => readPreference(key),
    () => preferenceDefaults[key],
  );
  const set = useCallback((next: Preferences[K]) => writePreference(key, next), [key]);
  return [value, set];
}
