import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "./utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: ReactNode;
  /** The next step, usually a Button or a Link styled as one. */
  action?: ReactNode;
  className?: string;
}

/** Shown when a list has nothing in it yet. It always says what will fill it, or what to do. */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-dashed px-5 py-6",
        className,
      )}
    >
      {Icon && (
        <span className="grid size-9 place-items-center rounded-md bg-secondary text-secondary-foreground">
          <Icon className="size-4" aria-hidden />
        </span>
      )}
      <div className="space-y-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
