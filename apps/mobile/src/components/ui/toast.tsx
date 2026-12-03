import { CheckCircle2, AlertCircle } from "lucide-react-native";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "./icon";
import { Text } from "./text";

type Tone = "success" | "error";
interface Toast {
  id: number;
  message: string;
  tone: Tone;
}

const ToastContext = createContext<((message: string, tone?: Tone) => void) | null>(null);

/** Brief confirmations ("Profile saved") and errors, also announced to screen readers. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  const show = useCallback((message: string, tone: Tone = "success") => {
    setToast({ id: Date.now(), message, tone });
    AccessibilityInfo.announceForAccessibility(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 160, useNativeDriver: true }).start(() =>
        setToast(null),
      );
    }, 3500);
    return () => clearTimeout(timer);
  }, [toast, opacity]);

  return (
    <ToastContext value={show}>
      {children}
      {toast && (
        <Animated.View
          pointerEvents="none"
          style={{ opacity, bottom: insets.bottom + 72 }}
          className="absolute left-4 right-4 items-center"
        >
          <View
            accessibilityLiveRegion="polite"
            className="flex-row items-center gap-2.5 rounded-lg border border-border bg-popover px-4 py-3 shadow-lg"
          >
            <Icon
              as={toast.tone === "success" ? CheckCircle2 : AlertCircle}
              color={toast.tone === "success" ? "success" : "destructive"}
              size={18}
            />
            <Text variant="label" className="text-popover-foreground">
              {toast.message}
            </Text>
          </View>
        </Animated.View>
      )}
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error("useToast must be used inside ToastProvider");
  return show;
}
