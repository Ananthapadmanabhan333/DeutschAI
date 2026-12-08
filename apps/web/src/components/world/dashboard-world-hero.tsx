"use client";

import dynamic from "next/dynamic";

const OpenWorldExplorer = dynamic(
  () => import("./open-world-explorer").then((m) => m.OpenWorldExplorer),
  {
    ssr: false,
    loading: () => (
      <div
        aria-label="Loading 3D Open-World German City"
        className="relative flex min-h-[520px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border border-emerald-900/40 bg-[#0d221b] p-6 text-center text-[#f7f2e9] shadow-2xl sm:min-h-[600px]"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 70% 25%, rgba(215,181,109,0.22), transparent 55%), linear-gradient(180deg, #0d221b 0%, #173c30 60%, #0b1c16 100%)",
          }}
        />
        <div className="relative z-10 max-w-md space-y-2.5">
          <p className="text-[11px] font-semibold tracking-[0.22em] text-[#d7b56d] uppercase">
            DeutschAI World · Open-World 3D German City
          </p>
          <p className="font-heading text-2xl font-semibold">
            Loading 8 German Districts &amp; Elektro-Auto…
          </p>
          <p className="text-xs text-[#dce7db]/80">
            Walk or drive across Berlin &amp; Munich streets, talk to 10 AI German NPCs, and enter 6
            mission buildings.
          </p>
        </div>
      </div>
    ),
  },
);

/**
 * Signed-in Dashboard 3D Open-World Hero: lazily mounts the live playable GTA-style
 * 8-district German city right at the top of `/dashboard` without inflating the initial JS budget.
 */
export function DashboardWorldHero() {
  return <OpenWorldExplorer />;
}
