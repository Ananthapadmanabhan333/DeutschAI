"use client";

import dynamic from "next/dynamic";

import type { PlaygroundRealm } from "@/components/universe/universe-playground";
import type { ProgressUniverseSnapshot } from "@/lib/universe";

const UniversePlayground = dynamic(
  () => import("./universe-playground").then((m) => m.UniversePlayground),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#0A1C16] p-6 text-center text-[#F5F7F2]">
        <span className="rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-[#5EEAD4] uppercase">
          Initializing WebGL 3D Universe
        </span>
        <p className="mt-3 font-heading text-2xl font-semibold sm:text-3xl">
          Loading DeutschAI 3D Spatial Interface…
        </p>
      </div>
    ),
  },
);

export function UniversePlaygroundShell({
  initialRealm = "home",
  embedded = false,
  liveSnapshot,
  showPublicAuth = true,
  learnerName,
}: {
  initialRealm?: PlaygroundRealm;
  embedded?: boolean;
  liveSnapshot?: ProgressUniverseSnapshot;
  showPublicAuth?: boolean;
  learnerName?: string;
}) {
  return (
    <UniversePlayground
      initialRealm={initialRealm}
      embedded={embedded}
      liveSnapshot={liveSnapshot}
      showPublicAuth={showPublicAuth}
      learnerName={learnerName}
    />
  );
}
