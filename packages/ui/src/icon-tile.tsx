import type { ComponentType, SVGProps } from "react";

import { cn } from "./utils";

const tones = {
  sage: "bg-secondary text-secondary-foreground",
  emerald: "bg-primary text-primary-foreground",
  stamp: "bg-stamp/25 text-stamp-foreground",
  terracotta: "bg-terracotta/12 text-terracotta",
  ivory: "bg-muted text-foreground",
} as const;

const sizes = {
  sm: "size-8 rounded-md [&_svg]:size-4",
  md: "size-10 rounded-lg [&_svg]:size-5",
  lg: "size-12 rounded-lg [&_svg]:size-6",
} as const;

/** A soft square holding an icon: the marker for a practice area, topic or setting. */
export function IconTile({
  icon: Icon,
  tone = "sage",
  size = "md",
  className,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone?: keyof typeof tones;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-grid shrink-0 place-items-center", tones[tone], sizes[size], className)}
      aria-hidden
    >
      <Icon />
    </span>
  );
}
