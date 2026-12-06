import type { StaticImageData } from "next/image";

/**
 * The photographs used on public pages (docs/DESIGN_SYSTEM.md, "Photography"). Files live in
 * `public/photos`; each entry records where it came from and its licence, and the footer of
 * the landing page credits every photo shown. An entry without `src` renders the illustrated
 * panel instead, so a page never shows a broken image.
 */
export interface Photo {
  src: StaticImageData | null;
  /** What the photo shows, for screen readers. */
  alt: string;
  /** Which part of the photo to keep when it is cropped (CSS object-position). */
  position?: string;
  credit?: {
    author: string;
    source: "Unsplash" | "Wikimedia Commons";
    licence: string;
    url: string;
  };
}

export type PhotoKey = "landing" | "auth" | "onboarding";

export const photos: Record<PhotoKey, Photo> = {
  landing: {
    src: null,
    alt: "Neuschwanstein Castle above an autumn forest, with the Alps behind it",
  },
  auth: {
    src: null,
    alt: "The Berlin Cathedral on the River Spree",
  },
  onboarding: {
    src: null,
    alt: "A traveller looking out over the roofs of a German old town",
  },
};

/** Photos that are actually shown, for the credits list. */
export function creditedPhotos(): (Photo & { credit: NonNullable<Photo["credit"]> })[] {
  return Object.values(photos).filter((p): p is Photo & { credit: NonNullable<Photo["credit"]> } =>
    Boolean(p.src && p.credit),
  );
}
