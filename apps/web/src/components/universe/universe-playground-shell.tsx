"use client";

import dynamic from "next/dynamic";

import type { ProgressUniverseSnapshot } from "@/lib/universe";

const UniversePlayground = dynamic(
  () => import("./universe-playground").then((m) => m.UniversePlayground),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-[#0B0E14] p-6 text-center text-[#F4F7FB]">
        <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sky-300 uppercase">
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
  initialRealm = "academy",
  embedded = false,
  liveSnapshot,
  showPublicAuth = true,
}: {
  initialRealm?: "city" | "academy" | "grammar" | "vocab" | "tutor" | "globe";
  embedded?: boolean;
  liveSnapshot?: ProgressUniverseSnapshot;
  showPublicAuth?: boolean;
}) {
  return (
    <UniversePlayground
      initialRealm={initialRealm}
      embedded={embedded}
      liveSnapshot={liveSnapshot}
      showPublicAuth={showPublicAuth}
    />
  );
}
