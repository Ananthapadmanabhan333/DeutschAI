"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { MathUtils, type Group } from "three";

import {
  resolvePlayerCollision,
  type AvatarCustomization,
} from "@/lib/open-world";

import { archPalette } from "../architecture/palette";

/**
 * Shared mutable player state ref updated at 60fps inside useFrame without triggering React
 * re-renders. Read by the third-person camera rig, rotating radar minimap, and proximity HUD.
 */
export interface PlayerTransformState {
  x: number;
  y: number;
  z: number;
  vy: number;
  heading: number;
  speed: number;
  grounded: boolean;
  driving: boolean;
}

export interface MobileControlInput {
  /** Normalized virtual joystick vector in [-1, 1]. */
  moveX: number;
  moveY: number;
  sprint: boolean;
  jumpRequested: boolean;
}

const WALK_SPEED = 6.6;
const SPRINT_SPEED = 12.2;
const CAR_MAX_SPEED = 22.0;
const JUMP_VELOCITY = 7.0;
const GRAVITY = -20.5;

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Playable Third-Person German-Learner Avatar with smooth procedural walk/run/jump/idle/talk
 * animation blending, WASD + Arrow + Shift + Space + Mobile Joystick + Gamepad controls,
 * and smooth circle-vs-AABB collision sliding across the 8-district city.
 */
export function PlayerAvatar3D({
  avatar,
  playerRef,
  cameraYawRef,
  mobileInputRef,
  teleportRef,
  controlsLocked,
  talking,
  driving,
  motion,
  shadows,
}: {
  avatar: AvatarCustomization;
  playerRef: RefObject<PlayerTransformState>;
  cameraYawRef: RefObject<number>;
  mobileInputRef: RefObject<MobileControlInput>;
  teleportRef: RefObject<[number, number] | null>;
  controlsLocked: boolean;
  talking: boolean;
  driving: boolean;
  motion: boolean;
  shadows: boolean;
}) {
  const rootRef = useRef<Group>(null);
  const bodyRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const leftLegRef = useRef<Group>(null);
  const rightLegRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const stridePhaseRef = useRef(0);

  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      return (
        el.isContentEditable ||
        el.tagName === "INPUT" ||
        el.tagName === "TEXTAREA" ||
        el.tagName === "SELECT"
      );
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const code = e.code;
      if (
        code === "KeyW" ||
        code === "KeyA" ||
        code === "KeyS" ||
        code === "KeyD" ||
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "ShiftLeft" ||
        code === "ShiftRight" ||
        code === "Space"
      ) {
        if (code === "Space" || code.startsWith("Arrow")) {
          e.preventDefault();
        }
        keysRef.current.add(code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.06);
    const p = playerRef.current;

    // Handle Fast Travel teleport request immediately
    if (teleportRef.current) {
      const [tx, tz] = teleportRef.current;
      const [rx, rz] = resolvePlayerCollision(tx, tz);
      p.x = rx;
      p.y = 0;
      p.z = rz;
      p.vy = 0;
      p.speed = 0;
      p.grounded = true;
      teleportRef.current = null;
    }

    let inputX = 0;
    let inputZ = 0;
    let wantsSprint = false;
    let wantsJump = false;

    if (!controlsLocked) {
      const keys = keysRef.current;
      if (keys.has("KeyW") || keys.has("ArrowUp")) inputZ -= 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) inputZ += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) inputX -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) inputX += 1;
      wantsSprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
      wantsJump = keys.has("Space");

      // Blend mobile virtual joystick input
      const mob = mobileInputRef.current;
      if (Math.hypot(mob.moveX, mob.moveY) > 0.08) {
        inputX = mob.moveX;
        inputZ = mob.moveY;
        if (Math.hypot(mob.moveX, mob.moveY) > 0.82) wantsSprint = true;
      }
      if (mob.sprint) wantsSprint = true;
      if (mob.jumpRequested) {
        wantsJump = true;
        mob.jumpRequested = false;
      }

      // Optional Gamepad API support (left stick + A button jump)
      if (typeof navigator !== "undefined" && typeof navigator.getGamepads === "function") {
        const pad = navigator.getGamepads()[0];
        if (pad) {
          const gx = pad.axes[0] ?? 0;
          const gy = pad.axes[1] ?? 0;
          if (Math.hypot(gx, gy) > 0.18) {
            inputX = gx;
            inputZ = gy;
            if (Math.hypot(gx, gy) > 0.85) wantsSprint = true;
          }
          if (pad.buttons[0]?.pressed) wantsJump = true;
        }
      }
    }

    const mag = Math.hypot(inputX, inputZ);
    p.driving = driving;
    const maxSpeed = driving ? CAR_MAX_SPEED : wantsSprint ? SPRINT_SPEED : WALK_SPEED;
    const collisionRadius = driving ? 1.35 : 0.65;

    if (mag > 0.05) {
      const nx = inputX / Math.max(1, mag);
      const nz = inputZ / Math.max(1, mag);
      const yaw = cameraYawRef.current;
      // Rotate movement vector into camera-relative ground plane
      const worldX = nx * Math.cos(yaw) + nz * Math.sin(yaw);
      const worldZ = -nx * Math.sin(yaw) + nz * Math.cos(yaw);

      const targetSpeed = Math.min(1, mag) * maxSpeed;
      p.speed = MathUtils.damp(p.speed, targetSpeed, driving ? 5.5 : 11, dt);

      const targetHeading = Math.atan2(worldX, worldZ);
      p.heading += shortestAngleDelta(p.heading, targetHeading) * Math.min(1, dt * (driving ? 6.5 : 12));

      const moveDirX = driving ? Math.sin(p.heading) : worldX;
      const moveDirZ = driving ? Math.cos(p.heading) : worldZ;

      const [resolvedX, resolvedZ] = resolvePlayerCollision(
        p.x + moveDirX * p.speed * dt,
        p.z + moveDirZ * p.speed * dt,
        collisionRadius,
      );
      p.x = resolvedX;
      p.z = resolvedZ;
    } else {
      p.speed = MathUtils.damp(p.speed, 0, driving ? 4.2 : 14, dt);
      if (driving && p.speed > 0.2) {
        const [resolvedX, resolvedZ] = resolvePlayerCollision(
          p.x + Math.sin(p.heading) * p.speed * dt,
          p.z + Math.cos(p.heading) * p.speed * dt,
          collisionRadius,
        );
        p.x = resolvedX;
        p.z = resolvedZ;
      }
    }

    // Jump & Gravity (on foot only)
    if (!driving && wantsJump && p.grounded) {
      p.vy = JUMP_VELOCITY;
      p.grounded = false;
    }
    if (driving) {
      p.y = 0;
      p.vy = 0;
      p.grounded = true;
    } else if (!p.grounded || p.y > 0) {
      p.vy += GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
      }
    }

    // Apply root world transform
    if (rootRef.current) {
      rootRef.current.position.set(p.x, p.y, p.z);
      rootRef.current.rotation.y = p.heading;
    }

    // Procedural animation blending (idle / walk / sprint / jump / talking)
    const t = motion ? state.clock.elapsedTime : 0;
    const speedNorm = Math.min(1.4, p.speed / WALK_SPEED);
    if (motion) {
      stridePhaseRef.current += dt * (4.5 + p.speed * 0.95);
    }
    const stride = motion && p.grounded ? Math.sin(stridePhaseRef.current) * Math.min(1, speedNorm) : 0;

    if (leftLegRef.current && rightLegRef.current) {
      const targetL = !p.grounded ? 0.35 : stride * 0.65;
      const targetR = !p.grounded ? -0.25 : -stride * 0.65;
      leftLegRef.current.rotation.x = MathUtils.damp(leftLegRef.current.rotation.x, targetL, 14, dt);
      rightLegRef.current.rotation.x = MathUtils.damp(rightLegRef.current.rotation.x, targetR, 14, dt);
    }

    if (leftArmRef.current && rightArmRef.current) {
      const armL = talking && motion ? -0.35 + Math.sin(t * 4.5) * 0.25 : -stride * 0.52;
      const armR = talking && motion ? -0.35 - Math.cos(t * 4.2) * 0.25 : stride * 0.52;
      leftArmRef.current.rotation.x = MathUtils.damp(leftArmRef.current.rotation.x, armL, 12, dt);
      rightArmRef.current.rotation.x = MathUtils.damp(rightArmRef.current.rotation.x, armR, 12, dt);
    }

    if (bodyRef.current) {
      const bounce = motion && p.grounded && speedNorm > 0.1
        ? Math.abs(Math.sin(stridePhaseRef.current)) * 0.065 * Math.min(1, speedNorm)
        : motion
          ? Math.sin(t * 1.9) * 0.015
          : 0;
      const lean = p.grounded ? Math.min(0.16, speedNorm * 0.1) : -0.06;
      bodyRef.current.position.y = MathUtils.damp(bodyRef.current.position.y, bounce, 14, dt);
      bodyRef.current.rotation.x = MathUtils.damp(bodyRef.current.rotation.x, lean, 10, dt);
    }

    if (headRef.current) {
      const lookYaw = talking && motion ? Math.sin(t * 2.4) * 0.14 : motion && speedNorm < 0.1 ? Math.sin(t * 0.7) * 0.12 : 0;
      headRef.current.rotation.y = MathUtils.damp(headRef.current.rotation.y, lookYaw, 8, dt);
    }
  });

  return (
    <group ref={rootRef}>
      {/* Champagne-gold player ground compass halo */}
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[driving ? 1.55 : 0.42, driving ? 1.72 : 0.52, 32]} />
        <meshBasicMaterial
          color={archPalette.light}
          transparent
          opacity={0.78}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      {/* Directional heading chevron on floor ring */}
      <mesh position={[0, 0.035, driving ? 2.15 : 0.58]} rotation-x={-Math.PI / 2}>
        <coneGeometry args={[driving ? 0.2 : 0.11, driving ? 0.36 : 0.22, 3]} />
        <meshBasicMaterial color={archPalette.light} toneMapped={false} />
      </mesh>

      {driving ? (
        /* Sleek German Emerald & Champagne-Gold Elektro-Auto City Sedan */
        <group>
          {/* Main lower chassis */}
          <mesh position={[0, 0.56, 0]} castShadow={shadows} receiveShadow={shadows}>
            <boxGeometry args={[1.68, 0.56, 3.6]} />
            <meshStandardMaterial color={avatar.coatColor} roughness={0.28} metalness={0.48} />
          </mesh>
          {/* Champagne trim stripe */}
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[1.72, 0.09, 3.45]} />
            <meshStandardMaterial color={avatar.accentColor} roughness={0.32} metalness={0.45} />
          </mesh>
          {/* Sleek cabin greenhouse */}
          <mesh position={[0, 1.06, -0.18]} castShadow={shadows}>
            <boxGeometry args={[1.42, 0.52, 1.85]} />
            <meshStandardMaterial color="#182C26" roughness={0.18} metalness={0.55} />
          </mesh>
          {/* Warm glowing LED headlights */}
          <mesh position={[-0.55, 0.62, 1.82]}>
            <boxGeometry args={[0.34, 0.14, 0.04]} />
            <meshBasicMaterial color="#FFF4CE" toneMapped={false} />
          </mesh>
          <mesh position={[0.55, 0.62, 1.82]}>
            <boxGeometry args={[0.34, 0.14, 0.04]} />
            <meshBasicMaterial color="#FFF4CE" toneMapped={false} />
          </mesh>
          {/* Terracotta-red rear brake light bar */}
          <mesh position={[0, 0.66, -1.82]}>
            <boxGeometry args={[1.4, 0.12, 0.04]} />
            <meshBasicMaterial color="#E05A3F" toneMapped={false} />
          </mesh>
          {/* Four alloy wheels */}
          {[
            [-0.84, 0.32, 1.12],
            [0.84, 0.32, 1.12],
            [-0.84, 0.32, -1.12],
            [0.84, 0.32, -1.12],
          ].map(([wx, wy, wz], idx) => (
            <mesh key={idx} position={[wx, wy, wz]} rotation-z={Math.PI / 2} castShadow={shadows}>
              <cylinderGeometry args={[0.32, 0.32, 0.24, 14]} />
              <meshStandardMaterial color="#1F2422" roughness={0.8} />
            </mesh>
          ))}
          {/* Subtle headlight ground glow */}
          <pointLight position={[0, 0.8, 2.8]} intensity={1.8} distance={9} color="#FFE9B5" />
        </group>
      ) : (
        <group ref={bodyRef}>
        {/* Articulated legs */}
        <group ref={leftLegRef} position={[-0.12, 0.72, 0]}>
          <mesh position={[0, -0.36, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.075, 0.065, 0.72, 8]} />
            <meshStandardMaterial color="#222C29" roughness={0.82} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.12, 0.72, 0]}>
          <mesh position={[0, -0.36, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.075, 0.065, 0.72, 8]} />
            <meshStandardMaterial color="#222C29" roughness={0.82} />
          </mesh>
        </group>

        {/* Tailored European coat */}
        <mesh position={[0, 1.06, 0]} castShadow={shadows}>
          <cylinderGeometry args={[0.22, 0.26, 0.7, 12]} />
          <meshStandardMaterial color={avatar.coatColor} roughness={0.62} metalness={0.08} />
        </mesh>
        {/* Scarf / lapel accent */}
        <mesh position={[0, 1.38, 0.04]} castShadow={shadows}>
          <cylinderGeometry args={[0.18, 0.21, 0.11, 12]} />
          <meshStandardMaterial color={avatar.accentColor} roughness={0.42} metalness={0.28} />
        </mesh>
        {/* Leather study satchel on back */}
        <mesh position={[0, 1.08, -0.22]} castShadow={shadows}>
          <boxGeometry args={[0.3, 0.36, 0.14]} />
          <meshStandardMaterial color="#6D4529" roughness={0.78} />
        </mesh>

        {/* Articulated arms */}
        <group ref={leftArmRef} position={[-0.27, 1.34, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.058, 0.05, 0.5, 8]} />
            <meshStandardMaterial color={avatar.coatColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, -0.5, 0.02]}>
            <icosahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color={avatar.skinColor} roughness={0.6} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.27, 1.34, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow={shadows}>
            <cylinderGeometry args={[0.058, 0.05, 0.5, 8]} />
            <meshStandardMaterial color={avatar.coatColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, -0.5, 0.02]}>
            <icosahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color={avatar.skinColor} roughness={0.6} />
          </mesh>
        </group>

        {/* Sculpted head & hair crown */}
        <group ref={headRef} position={[0, 1.6, 0]}>
          <mesh castShadow={shadows}>
            <icosahedronGeometry args={[0.18, 2]} />
            <meshStandardMaterial color={avatar.skinColor} roughness={0.55} />
          </mesh>
          <mesh position={[-0.058, 0.015, 0.16]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#1C2422" roughness={0.3} />
          </mesh>
          <mesh position={[0.058, 0.015, 0.16]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#1C2422" roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.06, -0.02]}>
            <sphereGeometry args={[0.186, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color={avatar.hairColor} roughness={0.75} />
          </mesh>
        </group>
      </group>
      )}
    </group>
  );
}
