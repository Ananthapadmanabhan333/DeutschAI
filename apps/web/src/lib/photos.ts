import type { StaticImageData } from "next/image";

import berlinerDom from "../../public/photos/berliner-dom.jpg";
import monschau from "../../public/photos/monschau-river.jpg";
import neuschwanstein from "../../public/photos/neuschwanstein-autumn.jpg";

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

const unsplash = "Unsplash License";

export const photos: Record<PhotoKey, Photo> = {
  landing: {
    src: neuschwanstein,
    alt: "Neuschwanstein Castle above an autumn forest, with an Alpine peak behind it",
    position: "30% 60%",
    credit: {
      author: "Praneeth Peiris",
      source: "Unsplash",
      licence: unsplash,
      url: "https://unsplash.com/photos/neuschwanstein-castle-surrounded-by-autumn-trees-and-mountains-zJfw38yJTgg",
    },
  },
  auth: {
    src: berlinerDom,
    alt: "The Berlin Cathedral seen across the River Spree, with a riverboat passing",
    position: "center 30%",
    credit: {
      author: "Nikita Pishchugin",
      source: "Unsplash",
      licence: unsplash,
      url: "https://unsplash.com/photos/a-boat-traveling-down-a-river-in-front-of-a-large-building-wvglER65e1I",
    },
  },
  onboarding: {
    src: monschau,
    alt: "A young woman sitting on a stone wall by the river in Monschau, among half-timbered houses",
    position: "35% center",
    credit: {
      author: "Kayla",
      source: "Unsplash",
      licence: unsplash,
      url: "https://unsplash.com/photos/woman-sitting-on-bridge-F5fXGkCKDKE",
    },
  },
};

/** Photos that are actually shown, for the credits list. */
export function creditedPhotos(): (Photo & { credit: NonNullable<Photo["credit"]> })[] {
  return Object.values(photos).filter((p): p is Photo & { credit: NonNullable<Photo["credit"]> } =>
    Boolean(p.src && p.credit),
  );
}
