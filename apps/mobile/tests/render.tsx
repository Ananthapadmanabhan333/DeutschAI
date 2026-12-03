import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ToastProvider } from "@/components/ui/toast";
import { AppThemeProvider } from "@/lib/theme";

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/** Wraps a tree in the providers every screen has: safe areas, theme and toasts. */
export function withProviders(ui: ReactElement) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
      <AppThemeProvider>
        <ToastProvider>{ui}</ToastProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

export function renderWithProviders(ui: ReactElement) {
  return render(withProviders(ui));
}
