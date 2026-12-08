"use client";

import type { ReactNode } from "react";

import { SceneHost } from "@/components/three/scene-host";
import type {
  LandmarkShowcaseSceneProps,
  ShowcaseVariant,
} from "@/components/three/scenes/landmark-showcase-scene";

const loadShowcaseScene = () => import("@/components/three/scenes/landmark-showcase-scene");

/**
 * Lazy 3D landmark stage for Auth (Berliner Dom & River Spree) and Onboarding (Monschau
 * river valley). Shows the instant zero-network `children` diorama first, then upgrades to
 * live procedural 3D when WebGL and motion are welcome.
 */
export function LandmarkShowcase({
  variant,
  decorative = false,
  className,
  children,
}: {
  variant: ShowcaseVariant;
  decorative?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const sceneProps: LandmarkShowcaseSceneProps = { variant };
  return (
    <SceneHost
      load={loadShowcaseScene}
      decorative={decorative}
      sceneProps={sceneProps}
      fallback={children}
      className={className}
    />
  );
}
