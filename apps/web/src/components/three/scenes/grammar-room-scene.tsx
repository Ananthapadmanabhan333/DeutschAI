"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Group } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { AudioManager, EnvironmentManager } from "@/lib/universe";

export type GrammarCaseId = "nominativ" | "akkusativ" | "dativ" | "genitiv";

export interface GrammarRoomSceneProps {
  activeCase: GrammarCaseId;
  onSelectCase: (c: GrammarCaseId) => void;
}

const CASE_PILLARS: {
  id: GrammarCaseId;
  label: string;
  articles: string;
  sentence: [string, string, string, string];
  pos: [number, number, number];
  height: number;
  color: string;
}[] = [
  {
    id: "nominativ",
    label: "Nominativ",
    articles: "der · die · das",
    sentence: ["Der Student", "lernt", "heute Deutsch", "im 3D-Raum."],
    pos: [-4.8, 0, 1.2],
    height: 3.4,
    color: "#38BDF8",
  },
  {
    id: "akkusativ",
    label: "Akkusativ",
    articles: "den · die · das",
    sentence: ["Ich", "sehe", "den neuen Lehrer", "am Campus."],
    pos: [-1.6, 0, -2.0],
    height: 4.1,
    color: "#3B82F6",
  },
  {
    id: "dativ",
    label: "Dativ",
    articles: "dem · der · dem",
    sentence: ["Wir", "helfen", "dem Freund", "mit der Übung."],
    pos: [1.6, 0, -2.0],
    height: 4.6,
    color: "#8B5CF6",
  },
  {
    id: "genitiv",
    label: "Genitiv",
    articles: "des · der · des",
    sentence: ["Das Dach", "des Gebäudes", "leuchtet", "in Gold."],
    pos: [4.8, 0, 1.2],
    height: 5.1,
    color: "#D7B56D",
  },
];

/**
 * 3D Interactive Grammar Chamber with In-World Spatial UI:
 * Floating 3D holographic tablets hover directly above each German Case Pillar,
 * and clickable 3D Satzklammer blocks display & speak real German sentence structure in 3D space.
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
  const [swapped, setSwapped] = useState(false);

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.12}
        camera={{ fov: 46, near: 0.1, far: 120, position: [0, 6.2, 11.5] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 16, 48]} />
        <ambientLight intensity={0.5} color="#CBD5E1" />
        <directionalLight position={[8, 14, 10]} intensity={1.5} color="#F4F7FB" />
        <pointLight
          position={[focused.pos[0], focused.height + 2, focused.pos[2]]}
          intensity={2.2}
          color={focused.color}
          distance={18}
        />

        {/* Graphite Chamber Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[14, 48]} />
          <meshStandardMaterial color="#111623" roughness={0.55} metalness={0.35} />
        </mesh>

        {/* Illuminated Concentric Grid Ring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[5.5, 5.75, 64]} />
          <meshBasicMaterial color="#8B5CF6" transparent opacity={0.45} />
        </mesh>

        {/* 4 Clickable German Case Pillars with In-World 3D Holographic Tablets */}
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

              {/* Floating 3D Spatial Pillar Sign */}
              <Html position={[0, pillar.height + 1.05, 0]} center zIndexRange={[10, 0]}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCase(pillar.id);
                    AudioManager.speakGerman(pillar.sentence.join(" "));
                  }}
                  className="cursor-pointer rounded-xl border px-2.5 py-1 text-center shadow-xl backdrop-blur-md transition-transform hover:scale-105"
                  style={{
                    backgroundColor: isSelected ? pillar.color : "rgba(11,14,20,0.88)",
                    borderColor: pillar.color,
                    color: isSelected ? "#0B0E14" : "#F4F7FB",
                  }}
                >
                  <span className="block text-[11px] font-bold">{pillar.label}</span>
                  <span className="block font-mono text-[9px] opacity-90">{pillar.articles}</span>
                </button>
              </Html>
            </group>
          );
        })}

        {/* Floating Interactive 3D Satzklammer (Sentence Bracket) Blocks */}
        <FloatingSentenceBridge
          reducedMotion={reducedMotion}
          accent={focused.color}
          words={
            swapped
              ? [focused.sentence[2], focused.sentence[1], focused.sentence[0], focused.sentence[3]]
              : focused.sentence
          }
          onToggleOrder={() => {
            AudioManager.playCue("select");
            setSwapped((s) => !s);
          }}
        />

        <CameraController
          target={[focused.pos[0] * 0.28, 2.3, -0.3]}
          distance={12.5}
          polar={1.15}
          autoOrbitSpeed={reducedMotion ? 0 : 0.06}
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
  words,
  onToggleOrder,
}: {
  reducedMotion: boolean;
  accent: string;
  words: [string, string, string, string];
  onToggleOrder: () => void;
}) {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (!reducedMotion && ref.current) {
      ref.current.position.y = 2.3 + Math.sin(state.clock.elapsedTime * 1.4) * 0.14;
    }
  });
  const slots = [
    { x: -3.3, role: "Pos 1", col: "#38BDF8" },
    { x: -1.1, role: "Verb (Pos 2)", col: "#D7B56D" },
    { x: 1.15, role: "Mittelfeld", col: "#8B5CF6" },
    { x: 3.4, role: "Satzende", col: "#D7B56D" },
  ];
  return (
    <group ref={ref} position={[0, 2.3, 2.4]}>
      {slots.map((b, i) => (
        <group key={b.role} position={[b.x, 0, 0]} onClick={onToggleOrder}>
          <mesh>
            <boxGeometry args={[1.85, 0.72, 0.45]} />
            <meshStandardMaterial
              color="#151923"
              emissive={b.col}
              emissiveIntensity={0.42}
              metalness={0.5}
              roughness={0.25}
            />
          </mesh>
          <Html position={[0, 0, 0.28]} center zIndexRange={[10, 0]}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleOrder();
                AudioManager.speakGerman(words.join(" "));
              }}
              className="cursor-pointer rounded-lg border border-white/20 bg-[#0B0E14]/90 px-2.5 py-1 text-center whitespace-nowrap text-[#F4F7FB] shadow-lg backdrop-blur-md hover:border-sky-400"
            >
              <span className="block text-[9px] font-semibold tracking-wider text-[#38BDF8] uppercase">
                {b.role}
              </span>
              <span lang="de" className="block text-xs font-semibold">
                {words[i]}
              </span>
            </button>
          </Html>
        </group>
      ))}
      <mesh position={[1.15, 0.9, 0]}>
        <boxGeometry args={[4.5, 0.08, 0.08]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}
