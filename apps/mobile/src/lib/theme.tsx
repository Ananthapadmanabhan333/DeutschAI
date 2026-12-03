import { themes, type ThemeColors } from "@deutschai/design-tokens";
import { useColorScheme } from "nativewind";
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { readThemePreference, saveThemePreference, type ThemePreference } from "./preferences";

interface AppTheme {
  scheme: "light" | "dark";
  /** Raw token colours, for props that can't take a className (icons, status bar, spinners). */
  colors: ThemeColors;
  preference: ThemePreference;
  setPreference: (value: ThemePreference) => void;
}

const ThemeContext = createContext<AppTheme | null>(null);

/** Light, dark or follow the device. NativeWind switches the `.dark` CSS variables. */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    void readThemePreference().then((saved) => {
      setPreferenceState(saved);
      setColorScheme(saved);
    });
  }, [setColorScheme]);

  const setPreference = useCallback(
    (value: ThemePreference) => {
      setPreferenceState(value);
      setColorScheme(value);
      void saveThemePreference(value);
    },
    [setColorScheme],
  );

  const scheme = colorScheme === "dark" ? "dark" : "light";
  const value = useMemo(
    () => ({ scheme, colors: themes[scheme], preference, setPreference }) as const,
    [scheme, preference, setPreference],
  );
  return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useAppTheme(): AppTheme {
  const theme = use(ThemeContext);
  if (!theme) throw new Error("useAppTheme must be used inside AppThemeProvider");
  return theme;
}
