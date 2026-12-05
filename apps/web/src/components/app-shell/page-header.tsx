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
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold sm:text-[2.5rem] sm:leading-[1.1]">{title}</h1>
        {description && <p className="max-w-prose text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
