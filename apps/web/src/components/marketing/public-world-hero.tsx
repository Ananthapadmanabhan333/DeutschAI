"use client";

import dynamic from "next/dynamic";

import type { PlaygroundRealm } from "@/components/universe/universe-playground";

const UniversePlayground = dynamic(
  () => import("@/components/universe/universe-playground").then((m) => m.UniversePlayground),
  {
    ssr: false,
    loading: () => (
      <div
        aria-label="Loading DeutschAI 3D German Open World"
        className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#0A1C16] via-[#14372B] to-[#0A1C16] p-6 text-center text-[#F5F7F2]"
      >
        <span className="rounded-full border border-[#EAC36F]/45 bg-[#EAC36F]/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#EAC36F] uppercase">
          DeutschAI · German Open World
        </span>
        <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">
          Entering 3D German City…
        </p>
        <p className="mt-1.5 max-w-md text-xs text-[#A5C4B8]">
          WASD to walk · Shift to sprint · F to drive · E to interact with NPCs & buildings · M for Map
        </p>
      </div>
    ),
  },
);

export function PublicWorldHero({
  fullscreen = true,
  initialRealm = "city",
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
