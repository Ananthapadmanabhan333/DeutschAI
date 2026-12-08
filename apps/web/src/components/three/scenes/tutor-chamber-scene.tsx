"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";

import { TutorCharacter3D } from "@/components/three/architecture/tutor-character";
import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import type { CharacterMood } from "@/lib/simulators";
import { AudioManager, EnvironmentManager } from "@/lib/universe";

export interface TutorChamberSceneProps {
  mood: CharacterMood;
  mode: "learning" | "immersion";
  speechLine?: string;
}

/**
 * 3D Holographic AI Tutor Chamber with In-World Spatial Speech Hologram:
 * Animated 3D Tutor Character (`TutorCharacter3D`) surrounded by reactive holographic
 * rings and an in-world floating German dialogue panel anchored right beside the tutor.
 */
export default function TutorChamberScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  mood,
  mode,
  speechLine,
}: SceneProps & TutorChamberSceneProps) {
  const sky = EnvironmentManager.skyForRealm("tutor-chamber");
  const accent = mode === "learning" ? "#38BDF8" : "#8B5CF6";
  const line =
    speechLine ??
    (mode === "immersion"
      ? "Hallo! Lass uns heute ganz natürlich auf Deutsch sprechen."
      : "Willkommen! Ich korrigiere jeden Satz direkt mit Grammatik-Tipps.");

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.15}
        camera={{ fov: 44, near: 0.1, far: 80, position: [0, 2.2, 5.2] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 10, 32]} />
        <ambientLight intensity={0.55} color="#E2E8F0" />
        <directionalLight position={[5, 8, 6]} intensity={1.5} color="#F4F7FB" />
        <pointLight position={[-4, 3, 2]} intensity={1.8} color={accent} distance={16} />
        <pointLight position={[4, 2, -3]} intensity={1.4} color="#D7B56D" distance={16} />

        {/* Illuminated Pedestal */}
        <mesh position={[0, -0.15, 0]}>
          <cylinderGeometry args={[1.65, 2.1, 0.3, 40]} />
          <meshStandardMaterial color="#151923" metalness={0.7} roughness={0.28} />
        </mesh>

        <HologramRings accent={accent} reducedMotion={reducedMotion} />

        <TutorCharacter3D
          position={[0, 0, 0]}
          mood={mood}
          motion={!reducedMotion}
          accentColor={accent}
          coatColor="#1E293B"
        />

        {/* In-World 3D Spatial Dialogue Hologram anchored beside the Tutor */}
        <Html position={[1.55, 1.85, 0.2]} center zIndexRange={[10, 0]}>
          <div className="w-56 rounded-2xl border border-sky-400/45 bg-[#0B0E14]/92 p-3 text-left text-[#F4F7FB] shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-semibold tracking-wider text-[#38BDF8] uppercase">
                {mode === "learning" ? "Learning Mode" : "Immersion Mode"}
              </span>
              <button
                type="button"
                onClick={() => AudioManager.speakGerman(line)}
                className="cursor-pointer rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-[#D7B56D]"
              >
                Speak
              </button>
            </div>
            <p lang="de" className="mt-1.5 text-xs leading-snug font-medium text-[#F4F7FB]">
              “{line}”
            </p>
          </div>
        </Html>

        <CameraController
          target={[0.25, 1.35, 0]}
          distance={4.9}
          polar={1.32}
          autoOrbitSpeed={reducedMotion ? 0 : 0.06}
          reducedMotion={reducedMotion}
          minDistance={3.2}
          maxDistance={9}
        />
      </SceneCanvas>
    </div>
  );
}

function HologramRings({ accent, reducedMotion }: { accent: string; reducedMotion: boolean }) {
  const outer = useRef<Mesh>(null);
  const inner = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (outer.current) outer.current.rotation.z += delta * 0.4;
    if (inner.current) {
      inner.current.rotation.z -= delta * 0.7;
      inner.current.rotation.x += delta * 0.25;
    }
  });
  return (
    <group>
      <mesh ref={outer} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[1.8, 1.92, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={0.85} />
      </mesh>
      <mesh ref={inner} position={[0, 1.4, -0.4]}>
        <torusGeometry args={[1.55, 0.025, 12, 64]} />
        <meshBasicMaterial color="#D7B56D" transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
