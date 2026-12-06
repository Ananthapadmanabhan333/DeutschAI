import type { CSSProperties, ReactNode } from "react";

import { cn } from "./utils";

const tones = {
  primary: "stroke-primary",
  stamp: "stroke-stamp",
  terracotta: "stroke-terracotta",
} as const;

/**
 * A circular progress meter ("3 of 5 lessons", "A2, 68%"). The centre holds whatever the
 * screen needs; `label` is what a screen reader hears, so make it a full sentence.
 *
 * It fills from empty when it appears (`animate-fill-ring`, defined in the web app's
 * globals.css; not under reduced motion) and eases to a new value when the value changes.
 */
export function ProgressRing({
  value,
  max = 100,
  size = 96,
  thickness = 8,
  tone = "primary",
  label,
  valueText,
  children,
  className,
}: {
  value: number;
  max?: number;
  size?: number;
  thickness?: number;
  tone?: keyof typeof tones;
  label: string;
  /** How a screen reader says the value, such as "8 of 15 minutes". */
  valueText?: string;
  children?: ReactNode;
  className?: string;
}) {
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const share = max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      aria-valuetext={valueText}
      className={cn("relative inline-grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          className="stroke-secondary"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={thickness}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - share)}
          style={{ "--ring-empty": circumference.toFixed(2) } as CSSProperties}
          className={cn(
            "transition-[stroke-dashoffset] duration-700 ease-standard motion-safe:animate-fill-ring",
            tones[tone],
          )}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
      )}
    </div>
  );
}
