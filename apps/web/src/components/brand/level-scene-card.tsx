"use client";

import type { CefrLevel } from "@/lib/api/queries";
import { levelPhoto } from "@/lib/levels";
import { PhotoPanel } from "@/components/brand/photo-panel";
import type { MapLevel } from "@/components/three/architecture/districts";
import { SceneHost } from "@/components/three/scene-host";
import type { DistrictCardSceneProps } from "@/components/three/scenes/district-card-scene";

const loadDistrictCardScene = () => import("@/components/three/scenes/district-card-scene");

function toMapLevel(level: CefrLevel): MapLevel {
  return level === "C2" ? "C1" : level;
}

/**
 * Interactive 3D CEFR architectural diorama card. Renders a zero-network vector diorama
 * immediately, then mounts the live rotating/draggable 3D WebGL German district scene
 * (`decorative={false}` so learners on mobile and desktop always experience live 3D).
 */
export function LevelSceneCard({
  level,
  badge,
  className,
}: {
  level: CefrLevel;
  badge?: string;
  className?: string;
}) {
  const sceneProps: DistrictCardSceneProps = { level: toMapLevel(level), badge };
  return (
    <SceneHost
      load={loadDistrictCardScene}
      decorative={false}
      sceneProps={sceneProps}
      fallback={<PhotoPanel photo={levelPhoto(level)} decorative className="size-full" />}
      className={className}
    />
  );
}
