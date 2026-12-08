import type { StaticImageData } from "next/image";

/**
 * Visual scene presets used across public and learner cards. All visuals render as instant,
 * zero-network procedural architectural dioramas (and seamlessly upgrade to live 3D WebGL
 * scenes on showcase surfaces via `SceneHost`), eliminating multi-megabyte JPEG downloads
 * while keeping the emerald, champagne-gold, ivory and terracotta aesthetic cohesive.
 */
export interface Photo {
  src: StaticImageData | null;
  /** What the scene shows, for screen readers. */
  alt: string;
  /** Which part to keep when cropped (CSS object-position), if a raster image is ever supplied. */
  position?: string;
  credit?: {
    author: string;
    source: "Unsplash" | "Wikimedia Commons";
    licence: string;
    url: string;
  };
}

export type PhotoKey =
  | "landing"
  | "auth"
  | "onboarding"
  | "village"
  | "station"
  | "culture"
  | "skyline"
  | "university";

export const photos: Record<PhotoKey, Photo> = {
  landing: {
    src: null,
    alt: "An evening German half-timbered town with a hilltop castle under a warm alpine twilight sky",
  },
  auth: {
    src: null,
    alt: "The domed German cathedral rising above the illuminated waters of the River Spree at dusk",
  },
  onboarding: {
    src: null,
    alt: "A stone arch bridge and half-timbered houses nestled in a twilight German river valley",
  },
  village: {
    src: null,
    alt: "A1 Village district: half-timbered gables, warm lit windows and a church spire",
  },
  station: {
    src: null,
    alt: "A2 Town district: a German regional train station and arched clock facade at dusk",
  },
  culture: {
    src: null,
    alt: "B1 Cultural Quarter: a classical German museum portico and fountain square",
  },
  skyline: {
    src: null,
    alt: "B2 Business District: illuminated modern glass towers rising behind historic rooftops",
  },
  university: {
    src: null,
    alt: "C1 University Hill: a hilltop German university hall and golden clock tower",
  },
};

/** Photos that actually load external/static licensed photography, for the credits list. */
export function creditedPhotos(): (Photo & { credit: NonNullable<Photo["credit"]> })[] {
  return Object.values(photos).filter((p): p is Photo & { credit: NonNullable<Photo["credit"]> } =>
    Boolean(p.src && p.credit),
  );
}
