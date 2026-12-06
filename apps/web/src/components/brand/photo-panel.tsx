import Image from "next/image";

import { photos, type PhotoKey } from "@/lib/photos";
import { cn } from "@/lib/utils";

/**
 * A photograph from the photo set, cropped to fill its box. The box's size and shape come from
 * `className` (rounded corners, or a `mask-wave-*` edge). Until a photo has been added, the
 * box shows an illustrated town in the emerald palette instead.
 */
export function PhotoPanel({
  photo,
  className,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
  decorative = false,
}: {
  photo: PhotoKey;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** The photo is mood only (the text beside it says what matters): hidden from screen readers. */
  decorative?: boolean;
}) {
  const entry = photos[photo];
  return (
    <div className={cn("relative overflow-hidden bg-sidebar", className)}>
      {entry.src ? (
        <Image
          src={entry.src}
          alt={decorative ? "" : entry.alt}
          fill
          sizes={sizes}
          priority={priority}
          placeholder="blur"
          className="object-cover"
          style={{ objectPosition: entry.position ?? "center" }}
        />
      ) : (
        <TownIllustration />
      )}
    </div>
  );
}

/**
 * Gabled houses, a church tower and a castle on a hill, drawn in line on emerald with a low
 * gold sun. Decorative: the page around it says what matters.
 */
export function TownIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMax slice"
      className={cn("absolute inset-0 size-full", className)}
      aria-hidden
    >
      {/* No gradients or ids: the panel can appear more than once on a page. */}
      <rect width="400" height="500" fill="var(--sidebar)" />
      <rect y="150" width="400" height="350" fill="var(--sidebar-accent)" opacity="0.6" />
      <circle cx="292" cy="178" r="46" fill="var(--stamp)" opacity="0.9" />
      {/* Hills and the castle */}
      <path
        d="M0 300 C70 262 130 250 190 268 C250 286 320 250 400 236 V500 H0Z"
        fill="var(--sidebar-border)"
        opacity="0.55"
      />
      <g fill="none" stroke="var(--sidebar-foreground)" strokeWidth="2" opacity="0.55">
        <path d="M86 270 V226 H98 V214 H110 V226 H122 V270" />
        <path d="M98 214 L104 196 L110 214" />
        <path d="M122 270 V240 H150 V270" />
        <path d="M150 240 L136 224 L122 240" />
      </g>
      {/* The town */}
      <g fill="var(--sidebar)" stroke="var(--sidebar-foreground)" strokeWidth="2.5">
        <path d="M-4 500 V378 L34 340 L72 378 V500Z" />
        <path d="M72 500 V360 L112 318 L152 360 V500Z" />
        <path d="M188 500 V250 L206 210 L224 250 V500Z" />
        <path d="M152 500 V392 L170 374 L188 392 V500Z" />
        <path d="M224 500 V370 L262 332 L300 370 V500Z" />
        <path d="M300 500 V388 L336 352 L372 388 V500Z" />
        <path d="M372 500 V364 L404 332 V500Z" />
      </g>
      <g fill="var(--stamp)" opacity="0.85">
        <rect x="24" y="400" width="10" height="14" />
        <rect x="102" y="384" width="10" height="14" />
        <rect x="122" y="420" width="10" height="14" />
        <rect x="201" y="290" width="10" height="16" />
        <rect x="252" y="396" width="10" height="14" />
        <rect x="326" y="410" width="10" height="14" />
      </g>
      <g stroke="var(--sidebar-foreground)" strokeWidth="2" opacity="0.6">
        <path d="M206 210 V188 M198 196 H214" />
        <path d="M72 430 H152 M224 446 H300" />
      </g>
    </svg>
  );
}
