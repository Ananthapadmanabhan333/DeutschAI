"use client";

import { Canvas, useFrame, type CameraProps } from "@react-three/fiber";
import { useEffect, useRef, type ReactNode } from "react";
import type { WebGLRenderer } from "three";

import { qualitySettings, type Quality } from "./quality";

/**
 * The one way scenes create a WebGL canvas, so every scene gets the same rules: the pixel
 * ratio and shadows of its quality level, no tone mapping (the brand colours stay true),
 * rendering only on demand, no rendering at all while inactive, and a report when the GPU
 * drops the context. Fiber disposes the scene's objects and the renderer on unmount.
 *
 * `ambient` scenes animate continuously while active (a drifting camera, smoke). Pass
 * `ambient={false}` under reduced motion; the scene then renders only when something changes.
 */
export function SceneCanvas({
  quality,
  active,
  ambient = false,
  camera,
  onReady,
  onError,
  children,
}: {
  quality: Quality;
  active: boolean;
  ambient?: boolean;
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
      flat
      dpr={settings.dpr}
      shadows={settings.shadows ? "percentage" : false}
      frameloop={!active ? "never" : ambient ? "always" : "demand"}
      camera={camera}
      gl={{
        antialias: settings.antialias,
        powerPreference: quality === "high" ? "high-performance" : "default",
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
      <FirstFrame onReady={onReady} />
      {children}
    </Canvas>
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
