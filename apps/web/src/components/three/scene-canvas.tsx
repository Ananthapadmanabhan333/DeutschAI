"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, type CameraProps } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import { ACESFilmicToneMapping, NoToneMapping, type WebGLRenderer } from "three";

import { qualitySettings, type Quality } from "./quality";

/**
 * The one way scenes create a WebGL canvas, so every scene gets the same rules: the pixel
 * ratio and shadows of its quality level, rendering only on demand, no rendering at all while
 * inactive, and a report when the GPU drops the context. Fiber disposes the scene's objects
 * and the renderer on unmount.
 *
 * `cinematic`: enables ACES filmic tone mapping and a zero-network GPU-generated procedural
 * studio Environment (PMREM) with warm ivory, champagne-gold, and deep-emerald bounce cards
 * so metallic espresso brass, glass facades, porcelain figures, and slate roofs catch soft
 * cinema-grade reflections without downloading any external HDRI files.
 *
 * `ambient` scenes animate continuously while active (a drifting camera, smoke). Pass
 * `ambient={false}` under reduced motion; the scene then renders only when something changes.
 */
export function SceneCanvas({
  quality,
  active,
  ambient = false,
  cinematic = false,
  exposure = 1.06,
  camera,
  onReady,
  onError,
  children,
}: {
  quality: Quality;
  active: boolean;
  ambient?: boolean;
  cinematic?: boolean;
  exposure?: number;
  camera?: CameraProps;
  onReady: () => void;
  onError: () => void;
  children: ReactNode;
}) {
  const settings = qualitySettings[quality];
  // Fiber drops the context on purpose when it disposes the canvas after unmount; only a
  // loss while the scene is still shown is a failure.
  const shown = useRef(true);
  const latestError = useRef(onError);
  useEffect(() => {
    latestError.current = onError;
  }, [onError]);
  // Next keeps recently visited routes rendered but hidden (React Activity), which runs this
  // cleanup but leaves the canvas, and its WebGL context, alive. Releasing the renderer here
  // gives the GPU memory back as soon as the scene is hidden or unmounted; `SceneHost` mounts a
  // fresh canvas if the route is shown again (found in stage 11).
  const renderer = useRef<WebGLRenderer | null>(null);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
      const gl = renderer.current;
      if (gl && !gl.getContext().isContextLost()) {
        gl.dispose();
        gl.forceContextLoss();
      }
    };
  }, []);
  return (
    <Canvas
      flat={!cinematic}
      dpr={settings.dpr}
      shadows={settings.shadows ? "percentage" : false}
      frameloop={!active ? "never" : ambient ? "always" : "demand"}
      camera={camera}
      gl={{
        antialias: settings.antialias,
        powerPreference: quality === "high" ? "high-performance" : "default",
        toneMapping: cinematic ? ACESFilmicToneMapping : NoToneMapping,
        toneMappingExposure: cinematic ? exposure : 1,
      }}
      onCreated={({ gl }) => {
        renderer.current = gl;
        gl.domElement.addEventListener("webglcontextlost", (event) => {
          if (!shown.current) return;
          event.preventDefault();
          latestError.current();
        });
      }}
    >
      {cinematic && quality !== "low" ? <ProceduralStudioEnv /> : null}
      <FirstFrame onReady={onReady} />
      {children}
    </Canvas>
  );
}

/**
 * Zero-network procedural studio IBL environment built purely from Lightformer panels in the
 * DeutschAI palette (warm ivory overhead softbox, champagne-gold golden-hour key bounce, and
 * deep emerald cool fill). Rendered once to a 128px PMREM cubemap on mount.
 */
function ProceduralStudioEnv() {
  return (
    <Environment resolution={128} frames={1} environmentIntensity={0.42}>
      {/* Overhead warm ivory skylight */}
      <Lightformer
        form="rect"
        intensity={1.6}
        color="#FFF5E4"
        scale={[14, 14, 1]}
        position={[0, 10, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />
      {/* Golden-hour warm key bounce */}
      <Lightformer
        form="circle"
        intensity={2.4}
        color="#F6CE8E"
        scale={7}
        position={[9, 5, 8]}
        target={[0, 0, 0]}
      />
      {/* Cool European sage-emerald fill bounce */}
      <Lightformer
        form="rect"
        intensity={1.1}
        color="#6EA08E"
        scale={[10, 6, 1]}
        position={[-9, 3, -6]}
        target={[0, 0, 0]}
      />
      {/* Subtle warm terracotta floor bounce */}
      <Lightformer
        form="ring"
        intensity={0.65}
        color="#C98A68"
        scale={10}
        position={[0, -6, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      />
    </Environment>
  );
}

/** Reports the first drawn frame once, outside the render loop. */
function FirstFrame({ onReady }: { onReady: () => void }) {
  const reported = useRef(false);
  const latest = useRef(onReady);
  useEffect(() => {
    latest.current = onReady;
  }, [onReady]);
  useFrame(() => {
    if (reported.current) return;
    reported.current = true;
    requestAnimationFrame(() => latest.current());
  });
  return null;
}
