"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { MathUtils, Vector3 } from "three";

import { CameraControllerConfig } from "@/lib/universe";

/**
 * Reusable Spatial CameraController for DeutschAI 3D Universe rooms & realms:
 * Smooth damped spherical orbit with pointer-drag rotation, scroll zoom, adjustable
 * sensitivity, automatic smooth camera glides to selected 3D focus targets, and instant
 * cuts under `reducedMotion`.
 */
export function CameraController({
  target = [0, 1.2, 0],
  distance = 13,
  polar = 1.08,
  autoOrbitSpeed = 0.08,
  sensitivity = 1,
  reducedMotion = false,
  minDistance = CameraControllerConfig.minDistance,
  maxDistance = CameraControllerConfig.maxDistance,
}: {
  target?: [number, number, number];
  distance?: number;
  polar?: number;
  autoOrbitSpeed?: number;
  sensitivity?: number;
  reducedMotion?: boolean;
  minDistance?: number;
  maxDistance?: number;
}) {
  const { camera, gl } = useThree();
  const stateRef = useRef({
    yaw: 0.45,
    pitch: polar,
    dist: distance,
    dragging: false,
    lastX: 0,
    lastY: 0,
    userInteracted: false,
  });
  const currentTarget = useRef(new Vector3(target[0], target[1], target[2]));
  const desiredTarget = useRef(new Vector3(target[0], target[1], target[2]));
  const desiredPos = useRef(new Vector3());

  useEffect(() => {
    desiredTarget.current.set(target[0], target[1], target[2]);
  }, [target]);

  useEffect(() => {
    stateRef.current.dist = MathUtils.clamp(distance, minDistance, maxDistance);
  }, [distance, minDistance, maxDistance]);

  useEffect(() => {
    const dom = gl.domElement;
    const onDown = (e: PointerEvent) => {
      stateRef.current.dragging = true;
      stateRef.current.userInteracted = true;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!stateRef.current.dragging) return;
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      const scale = 0.0055 * sensitivity;
      stateRef.current.yaw -= dx * scale;
      stateRef.current.pitch = MathUtils.clamp(
        stateRef.current.pitch - dy * scale,
        0.38,
        1.42,
      );
    };
    const onUp = () => {
      stateRef.current.dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.dist = MathUtils.clamp(
        stateRef.current.dist + e.deltaY * 0.012,
        minDistance,
        maxDistance,
      );
    };

    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
    };
  }, [gl, sensitivity, minDistance, maxDistance]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = stateRef.current;
    if (!s.dragging && !reducedMotion && autoOrbitSpeed > 0) {
      s.yaw += dt * autoOrbitSpeed * (s.userInteracted ? 0.35 : 1);
    }

    const alpha = reducedMotion ? 1 : 1 - Math.exp(-CameraControllerConfig.damping * dt);
    currentTarget.current.lerp(desiredTarget.current, alpha);

    const sinP = Math.sin(s.pitch);
    const cosP = Math.cos(s.pitch);
    desiredPos.current.set(
      currentTarget.current.x + s.dist * sinP * Math.sin(s.yaw),
      currentTarget.current.y + s.dist * cosP,
      currentTarget.current.z + s.dist * sinP * Math.cos(s.yaw),
    );

    camera.position.lerp(desiredPos.current, alpha);
    camera.lookAt(currentTarget.current);
  });

  return null;
}
