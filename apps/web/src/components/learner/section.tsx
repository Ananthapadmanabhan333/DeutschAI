import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** A titled block on a page, with an optional link to the full view. */
export function Section({
  title,
  href,
  linkLabel,
  children,
  className,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: ReactNode;
  className?: string;
}) {
  const id = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className={cn("min-w-0", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {href && linkLabel && (
          <Link
            href={href}
            className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
