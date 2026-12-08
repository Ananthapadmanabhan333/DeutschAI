"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { EnvironmentManager } from "@/lib/universe";

export type GrammarCaseId = "nominativ" | "akkusativ" | "dativ" | "genitiv";

export interface GrammarRoomSceneProps {
  activeCase: GrammarCaseId;
  onSelectCase: (c: GrammarCaseId) => void;
}

const CASE_PILLARS: {
  id: GrammarCaseId;
  pos: [number, number, number];
  height: number;
  color: string;
}[] = [
  { id: "nominativ", pos: [-4.8, 0, 1.2], height: 3.4, color: "#38BDF8" },
  { id: "akkusativ", pos: [-1.6, 0, -2.0], height: 4.1, color: "#3B82F6" },
  { id: "dativ", pos: [1.6, 0, -2.0], height: 4.6, color: "#8B5CF6" },
  { id: "genitiv", pos: [4.8, 0, 1.2], height: 5.1, color: "#D7B56D" },
];

/**
 * 3D Interactive Grammar Chamber:
 * Displays four architectural German Case Pillars (Nominativ, Akkusativ, Dativ, Genitiv)
 * plus a hovering 3D Satzklammer (Sentence Bracket) bridge linking Position-2 Verb and End-Verb.
 */
export default function GrammarRoomScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  activeCase,
  onSelectCase,
}: SceneProps & GrammarRoomSceneProps) {
  const sky = EnvironmentManager.skyForRealm("grammar-room");
  const focused = CASE_PILLARS.find((p) => p.id === activeCase) ?? CASE_PILLARS[0]!;

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.1}
        camera={{ fov: 46, near: 0.1, far: 120, position: [0, 6.2, 11.5] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 16, 48]} />
        <ambientLight intensity={0.5} color="#CBD5E1" />
        <directionalLight position={[8, 14, 10]} intensity={1.5} color="#F4F7FB" />
        <pointLight position={[focused.pos[0], focused.height + 2, focused.pos[2]]} intensity={2.2} color={focused.color} distance={18} />

        {/* Graphite Chamber Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[14, 48]} />
          <meshStandardMaterial color="#111623" roughness={0.55} metalness={0.35} />
        </mesh>

        {/* Illuminated Concentric Grid Rings */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[5.5, 5.75, 64]} />
          <meshBasicMaterial color="#8B5CF6" transparent opacity={0.45} />
        </mesh>

        {/* 4 Clickable German Case Pillars */}
        {CASE_PILLARS.map((pillar) => {
          const isSelected = pillar.id === activeCase;
          return (
            <group
              key={pillar.id}
              position={pillar.pos}
              onClick={(e) => {
                e.stopPropagation();
                onSelectCase(pillar.id);
              }}
              onPointerOver={() => {
                if (typeof document !== "undefined") document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                if (typeof document !== "undefined") document.body.style.cursor = "auto";
              }}
            >
              <mesh position={[0, pillar.height / 2, 0]}>
                <cylinderGeometry args={[0.72, 0.86, pillar.height, 8]} />
                <meshStandardMaterial
                  color={isSelected ? "#1E293B" : "#151923"}
                  metalness={0.65}
                  roughness={0.25}
                />
              </mesh>
              <mesh position={[0, pillar.height + 0.12, 0]}>
                <cylinderGeometry args={[0.82, 0.82, 0.18, 16]} />
                <meshStandardMaterial
                  color={pillar.color}
                  emissive={pillar.color}
                  emissiveIntensity={isSelected ? 1.2 : 0.4}
                />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[1.05, 1.28, 32]} />
                <meshBasicMaterial
                  color={pillar.color}
                  transparent
                  opacity={isSelected ? 0.95 : 0.28}
                />
              </mesh>
            </group>
          );
        })}

        {/* Floating 3D Satzklammer (Sentence Bracket) Blocks */}
        <FloatingSentenceBridge reducedMotion={reducedMotion} accent={focused.color} />

        <CameraController
          target={[focused.pos[0] * 0.3, 2.2, -0.4]}
          distance={12.5}
          polar={1.14}
          autoOrbitSpeed={reducedMotion ? 0 : 0.08}
          reducedMotion={reducedMotion}
          minDistance={7}
          maxDistance={20}
        />
      </SceneCanvas>
    </div>
  );
}

function FloatingSentenceBridge({
  reducedMotion,
  accent,
}: {
  reducedMotion: boolean;
  accent: string;
}) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!reducedMotion && ref.current) {
      ref.current.position.y = 2.4 + Math.sin(state.clock.elapsedTime * 1.4) * 0.18;
    }
  });
  const blocks: { x: number; w: number; col: string }[] = [
    { x: -3.2, w: 1.5, col: "#38BDF8" },
    { x: -1.1, w: 1.6, col: "#D7B56D" }, // Position 2 Verb
    { x: 1.1, w: 1.7, col: "#8B5CF6" },
    { x: 3.2, w: 1.5, col: "#D7B56D" }, // End Verb
  ];
  return (
    <group ref={ref} position={[0, 2.4, 2.2]}>
      {blocks.map((b, i) => (
        <mesh key={i} position={[b.x, 0, 0]}>
          <boxGeometry args={[b.w, 0.65, 0.45]} />
          <meshStandardMaterial
            color="#151923"
            emissive={b.col}
            emissiveIntensity={0.45}
            metalness={0.5}
            roughness={0.25}
          />
        </mesh>
      ))}
      {/* Glowing Satzklammer Arch connecting Verb 2 and Final Verb */}
      <mesh position={[1.05, 0.85, 0]}>
        <boxGeometry args={[4.4, 0.08, 0.08]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}
