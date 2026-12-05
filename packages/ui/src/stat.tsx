import type { ReactNode } from "react";

import { cn } from "./utils";

/** A figure and what it counts, read in that order ("12 days", "Streak"). */
export function Stat({
  value,
  label,
  hint,
  className,
}: {
  value: ReactNode;
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="order-2 text-sm text-muted-foreground">{label}</dt>
      <dd className="order-1 font-heading text-2xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="order-3 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}
