import { BotIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The tutor's mark beside its messages. While it is thinking or writing, a soft halo shows it
 * is present: a still ring that fades in and out, not a loop that pulls the eye.
 */
export function TutorAvatar({ thinking = false }: { thinking?: boolean }) {
  return (
    <span
      className="relative mt-1 grid size-9 shrink-0 place-items-center rounded-full bg-sidebar text-sidebar-foreground shadow-card"
      data-thinking={thinking || undefined}
      aria-hidden
    >
      <BotIcon className="size-4.5" />
      <span
        className={cn(
          "pointer-events-none absolute -inset-1 rounded-full ring-2 ring-primary/35 transition-opacity duration-300 ease-standard",
          thinking ? "opacity-100" : "opacity-0",
        )}
      />
    </span>
  );
}

/**
 * Three dots that brighten in turn while the tutor writes, beside a short label. The dots are
 * decoration (hidden from screen readers) and stand still under reduced motion; the label
 * carries the meaning.
 */
export function TypingIndicator({ label = "Writing…" }: { label?: string }) {
  return (
    <span className="flex items-center gap-2 text-sm text-muted-foreground" data-typing>
      <span className="flex items-center gap-1" aria-hidden>
        {[0, 200, 400].map((delay) => (
          <span
            key={delay}
            className="size-1.5 rounded-full bg-primary/60 motion-safe:animate-pulse"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </span>
      {label}
    </span>
  );
}
