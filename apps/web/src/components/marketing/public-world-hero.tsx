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
        className="relative flex h-dvh w-full flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#10141D] via-[#151D2B] to-[#10141D] p-6 text-center text-[#F5F7FC]"
      >
        <span className="rounded-full border border-[#4BA8FF]/45 bg-[#4BA8FF]/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#58DDF5] uppercase">
          DeutschAI · German Open World
        </span>
        <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">
          Entering 3D German City…
        </p>
        <p className="mt-1.5 max-w-md text-xs text-[#9BA8BE]">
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
