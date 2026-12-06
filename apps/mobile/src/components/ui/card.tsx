import { View, type ViewProps } from "react-native";

import { cn } from "@/lib/utils";

/** A white card with a hairline border and the soft shadow of the web app's cards. */
export function Card({ className, ...props }: ViewProps & { className?: string }) {
  return (
    <View
      className={cn(
        "rounded-xl border border-border bg-card p-4 shadow-sm shadow-black/10",
        className,
      )}
      {...props}
    />
  );
}
