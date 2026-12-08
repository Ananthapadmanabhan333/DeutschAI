"use client";

import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";

/**
 * AAA Cinema Postprocessing Stack (`@react-three/postprocessing` + `postprocessing`):
 * Mounted only on `high` and `ultra` quality profiles so Midnight streetlights,
 * electric-blue portals, and champagne-gold beacons bloom smoothly without hurting mobile FPS.
 */
export function CinemaPostProcessing({
  bloom = true,
  vignette = false,
}: {
  bloom?: boolean;
  vignette?: boolean;
}) {
  if (!bloom && !vignette) return null;
  if (bloom && vignette) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.82} intensity={0.48} />
        <Vignette eskil={false} offset={0.22} darkness={0.42} />
      </EffectComposer>
    );
  }
  if (bloom) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur luminanceThreshold={0.85} intensity={0.42} />
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      <Vignette eskil={false} offset={0.22} darkness={0.42} />
    </EffectComposer>
  );
}
