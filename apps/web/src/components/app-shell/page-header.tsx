import type { ReactNode } from "react";

/**
 * The title of a signed-in page, set in Playfair Display, with an optional sentence below it
 * and actions on the right.
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4">
      <div className="min-w-0 space-y-1.5 sm:space-y-2">
        <h1 className="text-2xl leading-tight font-semibold sm:text-[2.5rem] sm:leading-[1.1]">
          {title}
        </h1>
        {description && <p className="max-w-prose text-sm text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
