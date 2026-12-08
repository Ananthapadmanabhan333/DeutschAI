"use client";

import dynamic from "next/dynamic";

const UniversePlayground = dynamic(
  () => import("@/components/universe/universe-playground").then((m) => m.UniversePlayground),
  {
    ssr: false,
    loading: () => (
      <div
        aria-label="Loading DeutschAI 3D Spatial Universe"
        className="relative flex min-h-[540px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-sky-400/25 bg-[#0B0E14] p-6 text-center text-[#F4F7FB] shadow-2xl sm:min-h-[640px]"
      >
        <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sky-300 uppercase">
          DeutschAI 3D Spatial Universe
        </span>
        <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">
          Loading 6 Interactive 3D German Realms…
        </p>
        <p className="mt-1.5 max-w-md text-xs text-[#9AA7BD]">
          3D Academy Campus (A1–C2) · 3D German City · 3D Grammar Chamber · 3D Vocabulary
          Apartment · 3D AI Tutor · 3D Progress Globe
        </p>
      </div>
    ),
  },
);

/**
 * Zero-login 3D Spatial Universe Hero mounted directly on `/` (and `/play`):
 * Keeps Three.js cleanly code-split out of `index.html`'s 300 KB gzip budget while opening
 * directly into the full 6-realm 3D interactive spatial interface.
 */
export function PublicWorldHero({ fullscreen = false }: { fullscreen?: boolean }) {
  return (
    <UniversePlayground
      initialRealm="academy"
      embedded={!fullscreen}
      showPublicAuth={fullscreen}
    />
  );
}
