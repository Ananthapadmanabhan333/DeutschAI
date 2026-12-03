"use client";

import { RadioGroupItem } from "@deutschai/ui/radio-group";
import { cn } from "@/lib/utils";

/** A radio option drawn as a selectable row. The whole row is the label, so it is easy to hit. */
export function ChoiceCard({
  value,
  id,
  title,
  description,
  aside,
  selected,
}: {
  value: string;
  id: string;
  title: string;
  description?: string;
  aside?: string;
  selected: boolean;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border bg-card px-4 py-3 transition-colors hover:border-input",
        selected && "border-primary bg-secondary/60 hover:border-primary",
      )}
    >
      <RadioGroupItem value={value} id={id} className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {description && <span className="block text-sm text-muted-foreground">{description}</span>}
      </span>
      {aside && (
        <span className="font-heading text-sm font-semibold text-muted-foreground" aria-hidden>
          {aside}
        </span>
      )}
    </label>
  );
}
