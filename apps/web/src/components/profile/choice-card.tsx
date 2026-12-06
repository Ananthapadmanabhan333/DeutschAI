"use client";

import { CheckIcon, type LucideIcon } from "lucide-react";

import { IconTile } from "@deutschai/ui/icon-tile";
import { RadioGroupItem } from "@deutschai/ui/radio-group";
import { cn } from "@/lib/utils";

/**
 * A radio option drawn as a selectable card. The whole card is the label, so it is easy to
 * hit. With an `icon` it becomes a tile (icon, title, line of text) with a check mark when
 * chosen, as in the onboarding goal step; the radio itself stays for keyboard and screen
 * reader users, and the tile shows its focus.
 */
export function ChoiceCard({
  value,
  id,
  title,
  description,
  aside,
  icon,
  selected,
}: {
  value: string;
  id: string;
  title: string;
  description?: string;
  aside?: string;
  icon?: LucideIcon;
  selected: boolean;
}) {
  if (icon) {
    return (
      <label
        htmlFor={id}
        className={cn(
          "relative flex h-full cursor-pointer flex-col gap-3 rounded-xl border bg-card p-4 transition-[border-color,box-shadow] hover:border-input",
          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
          selected && "border-primary shadow-card ring-1 ring-primary hover:border-primary",
        )}
      >
        <RadioGroupItem value={value} id={id} className="sr-only" />
        <span className="flex items-start justify-between gap-2">
          <IconTile icon={icon} tone={selected ? "emerald" : "sage"} />
          {selected ? (
            <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
              <CheckIcon className="size-3.5" aria-hidden />
            </span>
          ) : (
            aside && (
              <span
                className="font-heading text-sm font-semibold text-muted-foreground"
                aria-hidden
              >
                {aside}
              </span>
            )
          )}
        </span>
        <span className="min-w-0">
          <span className="block font-medium">{title}</span>
          {description && (
            <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
          )}
        </span>
      </label>
    );
  }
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
