import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type ThemePreference = "light" | "dark" | "system";
const KEY = "deutschai.theme";

/** Reads the saved appearance choice. Falls back to following the device. */
export async function readThemePreference(): Promise<ThemePreference> {
  try {
    const value =
      Platform.OS === "web"
        ? globalThis.localStorage?.getItem(KEY)
        : await SecureStore.getItemAsync(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export async function saveThemePreference(value: ThemePreference): Promise<void> {
  try {
    if (Platform.OS === "web") globalThis.localStorage?.setItem(KEY, value);
    else await SecureStore.setItemAsync(KEY, value);
  } catch {
    // Not saving a preference is harmless; the app keeps working with the current choice.
  }
}
