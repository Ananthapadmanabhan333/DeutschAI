import type { ComponentProps } from "react";

import { cn } from "./utils";

/** A key or shortcut as printed on a keyboard. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-current/20 px-1 font-sans text-[0.6875rem] font-medium opacity-80",
        className,
      )}
      {...props}
    />
  );
}
