"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group, type Mesh } from "three";

import type { CharacterMood } from "@/lib/simulators";

import { VoiceRippleRings } from "./cinematic-fx";
import type { Vec3 } from "./geometry";
import { archPalette } from "./palette";

/**
 * Stylized European architectural-figurine 3D AI Tutor Character.
 * Reacts cleanly in real time to live conversation states (`idle`, `listening`, `thinking`,
 * `speaking`, `success`, `encouragement`) while respecting `reducedMotion`.
 */
export function TutorCharacter3D({
  position,
  rotationY = 0,
  coatColor = "#173C30",
  accentColor = "#D7B56D",
  mood = "idle",
  motion = true,
}: {
  position: Vec3;
  rotationY?: number;
  coatColor?: string;
  accentColor?: string;
  mood?: CharacterMood;
  motion?: boolean;
}) {
  const bodyRef = useRef<Group>(null);
  const headRef = useRef<Group>(null);
  const leftArmRef = useRef<Group>(null);
  const rightArmRef = useRef<Group>(null);
  const auraRef = useRef<Mesh>(null);
  const thoughtRef = useRef<Group>(null);

  useFrame((state, delta) => {
    const t = motion ? state.clock.elapsedTime : 0;
    const step = Math.min(delta, 0.1);

    if (bodyRef.current) {
      // Gentle breathing + celebratory bounce on success
      const targetY =
        mood === "success" && motion
          ? Math.abs(Math.sin(t * 4.5)) * 0.08
          : motion
            ? Math.sin(t * 1.8) * 0.014
            : 0;
      const targetLeanX = mood === "listening" ? 0.08 : mood === "encouragement" ? 0.05 : 0;
      bodyRef.current.position.y = MathUtils.damp(bodyRef.current.position.y, targetY, 8, step);
      bodyRef.current.rotation.x = MathUtils.damp(bodyRef.current.rotation.x, targetLeanX, 6, step);
    }

    if (headRef.current) {
      let targetPitch = 0;
      let targetYaw = 0;
      let targetRoll = 0;
      if (motion) {
        if (mood === "speaking") {
          targetPitch = Math.sin(t * 6.2) * 0.09;
          targetYaw = Math.sin(t * 2.3) * 0.12;
        } else if (mood === "thinking") {
          targetPitch = -0.14 + Math.sin(t * 1.4) * 0.04;
          targetYaw = 0.22;
        } else if (mood === "listening") {
          targetRoll = 0.11;
          targetPitch = Math.sin(t * 2.5) * 0.04;
        } else if (mood === "success") {
          targetPitch = Math.sin(t * 7) * 0.14;
        } else if (mood === "encouragement") {
          targetRoll = -0.09;
          targetPitch = 0.06;
        } else {
          targetYaw = Math.sin(t * 0.65) * 0.16;
        }
      }
      headRef.current.rotation.x = MathUtils.damp(headRef.current.rotation.x, targetPitch, 8, step);
      headRef.current.rotation.y = MathUtils.damp(headRef.current.rotation.y, targetYaw, 6, step);
      headRef.current.rotation.z = MathUtils.damp(headRef.current.rotation.z, targetRoll, 6, step);
    }

    if (leftArmRef.current && rightArmRef.current) {
      let lTarget = 0.06;
      let rTarget = -0.06;
      if (motion) {
        if (mood === "speaking") {
          lTarget = 0.24 + Math.sin(t * 4.5) * 0.18;
          rTarget = -0.24 - Math.cos(t * 4.2) * 0.18;
        } else if (mood === "success") {
          lTarget = 0.65 + Math.sin(t * 5) * 0.12;
          rTarget = -0.65 - Math.sin(t * 5) * 0.12;
        } else if (mood === "thinking") {
          rTarget = -0.55;
        }
      }
      leftArmRef.current.rotation.z = MathUtils.damp(
        leftArmRef.current.rotation.z,
        lTarget,
        7,
        step,
      );
      rightArmRef.current.rotation.z = MathUtils.damp(
        rightArmRef.current.rotation.z,
        rTarget,
        7,
        step,
      );
    }

    if (auraRef.current) {
      const pulse =
        motion && (mood === "speaking" || mood === "listening" || mood === "success")
          ? 1 + Math.sin(t * 4.2) * 0.14
          : 1;
      auraRef.current.scale.set(pulse, pulse, 1);
    }

    if (thoughtRef.current) {
      thoughtRef.current.visible = mood === "thinking";
      if (motion && mood === "thinking") {
        thoughtRef.current.rotation.y = t * 2.2;
      }
    }
  });

  const auraColor =
    mood === "success"
      ? "#7FCB9C"
      : mood === "listening"
        ? "#6FB8D9"
        : mood === "speaking" || mood === "thinking"
          ? archPalette.light
          : "#5F8F7C";

  return (
    <group position={position} rotation-y={rotationY}>
      {/* Semantic ground aura ring */}
      <mesh ref={auraRef} position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.38, 0.48, 36]} />
        <meshBasicMaterial
          color={auraColor}
          transparent
          opacity={mood === "idle" ? 0.35 : 0.85}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>

      {/* Luminous acoustic voice/listening ripple rings */}
      <VoiceRippleRings
        active={mood === "speaking" || mood === "listening" || mood === "success"}
        color={auraColor}
        motion={motion}
      />

      {/* Warm cinema portrait fill around the sculpted character */}
      <pointLight
        position={[0.35, 1.75, 0.75]}
        intensity={mood === "speaking" || mood === "success" ? 0.95 : 0.42}
        distance={3.2}
        color={mood === "listening" ? "#A9DCF2" : "#FFE6B8"}
      />

      <group ref={bodyRef}>
        {/* Legs / Pedestal base */}
        <mesh position={[-0.1, 0.38, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.065, 0.76, 8]} />
          <meshStandardMaterial color="#27312E" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0.1, 0.38, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.065, 0.76, 8]} />
          <meshStandardMaterial color="#27312E" flatShading roughness={0.85} />
        </mesh>

        {/* Tailored European coat / torso */}
        <mesh position={[0, 1.06, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.25, 0.68, 12]} />
          <meshStandardMaterial color={coatColor} roughness={0.62} metalness={0.08} />
        </mesh>
        {/* Champagne / Terracotta brushed-brass lapel / scarf collar */}
        <mesh position={[0, 1.38, 0.04]} castShadow>
          <cylinderGeometry args={[0.17, 0.2, 0.1, 12]} />
          <meshStandardMaterial color={accentColor} roughness={0.38} metalness={0.34} />
        </mesh>

        {/* Left & Right articulated arms */}
        <group ref={leftArmRef} position={[-0.26, 1.32, 0]}>
          <mesh position={[0, -0.24, 0.04]} castShadow>
            <cylinderGeometry args={[0.055, 0.048, 0.5, 8]} />
            <meshStandardMaterial color={coatColor} flatShading roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.5, 0.06]}>
            <icosahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color="#EEDAC4" flatShading roughness={0.7} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.26, 1.32, 0]}>
          <mesh position={[0, -0.24, 0.04]} castShadow>
            <cylinderGeometry args={[0.055, 0.048, 0.5, 8]} />
            <meshStandardMaterial color={coatColor} flatShading roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.5, 0.06]}>
            <icosahedronGeometry args={[0.055, 0]} />
            <meshStandardMaterial color="#EEDAC4" flatShading roughness={0.7} />
          </mesh>
        </group>

        {/* Sculpted architectural head */}
        <group ref={headRef} position={[0, 1.58, 0]}>
          <mesh castShadow>
            <icosahedronGeometry args={[0.175, 2]} />
            <meshStandardMaterial color="#F1DFCA" roughness={0.52} metalness={0.04} />
          </mesh>
          {/* Minimalist expressive eyes */}
          <mesh position={[-0.056, 0.015, 0.155]}>
            <sphereGeometry args={[0.017, 8, 8]} />
            <meshStandardMaterial color="#1E2825" roughness={0.3} />
          </mesh>
          <mesh position={[0.056, 0.015, 0.155]}>
            <sphereGeometry args={[0.017, 8, 8]} />
            <meshStandardMaterial color="#1E2825" roughness={0.3} />
          </mesh>
          {/* Stylized dark hair crown */}
          <mesh position={[0, 0.06, -0.02]}>
            <sphereGeometry args={[0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
            <meshStandardMaterial color="#3A2D24" roughness={0.72} metalness={0.06} />
          </mesh>
        </group>

        {/* Orbiting champagne thinking indicator */}
        <group ref={thoughtRef} position={[0, 1.98, 0]} visible={false}>
          {[0, 1, 2].map((i) => {
            const a = (i / 3) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22]}>
                <octahedronGeometry args={[0.045, 0]} />
                <meshBasicMaterial color={archPalette.light} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
      </group>
    </group>
  );
}
