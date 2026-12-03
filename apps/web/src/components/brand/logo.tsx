import Link from "next/link";

import { cn } from "@/lib/utils";

/** The DeutschAI wordmark. The small block is an exam-form checkbox, ticked. */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 rounded-sm text-foreground", className)}
      aria-label="DeutschAI home"
    >
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <rect x="1" y="1" width="18" height="18" rx="4" className="fill-primary" />
        <path
          d="M5.5 10.5l3 3 6-7"
          fill="none"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-primary-foreground"
        />
      </svg>
      <span className="font-heading text-lg font-semibold tracking-tight">DeutschAI</span>
    </Link>
  );
}
