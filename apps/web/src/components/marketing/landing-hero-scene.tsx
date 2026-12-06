"use client";

import type { ReactNode } from "react";

import { SceneHost } from "@/components/three/scene-host";

const loadLandingScene = () => import("@/components/three/scenes/landing-scene");

/**
 * The landing page's hero picture: the photo (`children`) first, then, on devices that can
 * draw it, the evening town and castle in 3D. Only `SceneHost` ships with the page; three.js
 * and the scene load in their own chunk once the hero is on screen.
 */
export function LandingHeroScene({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <SceneHost load={loadLandingScene} fallback={children} className={className} />;
}
