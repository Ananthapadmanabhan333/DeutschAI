"use client";

import dynamic from "next/dynamic";

const PublicWorldExperience = dynamic(() => import("./public-world-experience"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[68vh] min-h-[460px] max-h-[720px] w-full flex-col items-center justify-center gap-3 rounded-3xl border border-white/10 bg-sidebar p-6 text-center text-sidebar-foreground shadow-raised">
      <span className="rounded-full bg-stamp px-3 py-1 font-heading text-xs font-bold text-stamp-foreground">
        DEUTSCHAI WORLD · 3D OPEN WORLD
      </span>
      <p className="font-heading text-2xl font-semibold">Loading 8-District 3D German City…</p>
      <p className="max-w-md text-xs text-sidebar-muted-foreground">
        Preparing third-person avatar, drivable German Elektro-Auto (F), rotating radar minimap, 10
        German residents, and 6 playable interiors.
      </p>
    </div>
  ),
});

/**
 * Lightweight client shell dynamically importing the full playable GTA-style 3D German City
 * on `/` and `/play` so Three.js & open-world assets stay completely outside `index.html`'s
 * initial static JS budget.
 */
export function PublicWorldHero({ fullscreen = false }: { fullscreen?: boolean }) {
  return <PublicWorldExperience fullscreen={fullscreen} />;
}
