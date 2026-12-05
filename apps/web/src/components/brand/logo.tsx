import Link from "next/link";

import { cn } from "@/lib/utils";

/** The round flag mark on its own: German black, red and gold in a coin. */
export function LogoMark({ className }: { className?: string }) {
  // Rounded with CSS rather than an SVG clip path: the mark appears more than once per page,
  // and a clip path id inside a hidden copy stops clipping the visible one.
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-6 shrink-0 overflow-hidden rounded-full", className)}
      aria-hidden
    >
      <rect width="24" height="8" y="0" fill="#1D1D1B" />
      <rect width="24" height="8" y="8" fill="#C8202F" />
      <rect width="24" height="8" y="16" fill="#E9B934" />
      <circle cx="12" cy="12" r="11.5" fill="none" stroke="currentColor" strokeOpacity="0.2" />
    </svg>
  );
}

/**
 * The DeutschAI wordmark: the flag coin and the name set in Playfair Display. `onDark` is for
 * the emerald navigation column.
 */
export function Logo({
  href = "/",
  className,
  onDark = false,
}: {
  href?: string;
  className?: string;
  onDark?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 rounded-sm",
        onDark ? "text-sidebar-foreground focus-visible:outline-sidebar-ring" : "text-foreground",
        className,
      )}
      aria-label="DeutschAI home"
    >
      <LogoMark />
      <span className="font-heading text-xl font-semibold tracking-tight">DeutschAI</span>
    </Link>
  );
}
