import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { IconTile } from "@deutschai/ui/icon-tile";

/**
 * The title block of a practice area (AI Tutor, Speaking Lab, Listening Lab, Writing Studio):
 * a soft icon tile, the title in Playfair and one sentence on what the area is for.
 */
export function StudioHeader({
  icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-start gap-4">
      <IconTile icon={icon} tone="sage" size="lg" className="hidden sm:inline-grid" />
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-semibold sm:text-[2.5rem]">{title}</h1>
        <div className="mt-1.5 max-w-2xl text-muted-foreground">{description}</div>
      </div>
      {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </header>
  );
}
