"use client";

import dynamic from "next/dynamic";

import type { PlaygroundRealm } from "@/components/universe/universe-playground";

const UniversePlayground = dynamic(
  () => import("@/components/universe/universe-playground").then((m) => m.UniversePlayground),
  {
    ssr: false,
    loading: () => (
      <div
        aria-label="Loading DeutschAI 3D Berlin Universe"
        className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#0A1C16] via-[#14372B] to-[#0A1C16] p-6 text-center text-[#F5F7F2]"
      >
        <span className="rounded-full border border-[#EAC36F]/45 bg-[#EAC36F]/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#EAC36F] uppercase">
          DeutschAI · 3D Berlin Universe
        </span>
        <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">
          Entering Berlin 3D Learning World…
        </p>
        <p className="mt-1.5 max-w-md text-xs text-[#A5C4B8]">
          Academy (A1–C2) · Grammar · Vocabulary · AI Tutor · Learning Globe · Practice World
        </p>
      </div>
    ),
  },
);

/**
 * Zero-login 3D Spatial Universe Hero mounted directly on `/` (and `/play`):
 * Keeps Three.js cleanly code-split out of `index.html`'s 300 KB gzip budget while opening
 * straight into the full-viewport AAA 3D Berlin Home Universe.
 */
export function PublicWorldHero({
  fullscreen = true,
  initialRealm = "home",
}: {
  fullscreen?: boolean;
  initialRealm?: PlaygroundRealm;
}) {
  return (
    <UniversePlayground
      initialRealm={initialRealm}
      embedded={!fullscreen}
      showPublicAuth
    />
  );
}
