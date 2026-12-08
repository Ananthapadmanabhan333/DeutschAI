"use client";

import { Html, Sparkles, Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { MathUtils, Vector3, type Group, type Mesh } from "three";

import { CinemaPostProcessing } from "@/components/three/cinema-postprocessing";
import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { AudioManager, EnvironmentManager } from "@/lib/universe";

export type GrammarCaseId = "nominativ" | "akkusativ" | "dativ" | "genitiv";

export interface GrammarRoomSceneProps {
  activeCase: GrammarCaseId;
  onSelectCase: (c: GrammarCaseId) => void;
}

interface CasePillarSpec {
  id: GrammarCaseId;
  label: string;
  roleEn: string;
  questionCue: string;
  articles: string;
  indefinite: string;
  sentence: [string, string, string, string];
  translationEn: string;
  highlightSlot: 0 | 2;
  pos: [number, number, number];
  height: number;
  color: string;
}

const CASE_PILLARS: CasePillarSpec[] = [
  {
    id: "nominativ",
    label: "Nominativ",
    roleEn: "Subject",
    questionCue: "Who / What does it?",
    articles: "der · die · das",
    indefinite: "ein · eine · ein",
    sentence: ["Der Student", "lernt", "heute Deutsch", "im 3D-Raum."],
    translationEn: "The student is learning German today in the 3D room.",
    highlightSlot: 0,
    pos: [-4.8, 0, 1.2],
    height: 3.4,
    color: "#38BDF8",
  },
  {
    id: "akkusativ",
    label: "Akkusativ",
    roleEn: "Direct Object",
    questionCue: "Whom / What?",
    articles: "den · die · das",
    indefinite: "einen · eine · ein",
    sentence: ["Ich", "sehe", "den neuen Lehrer", "am Campus."],
    translationEn: "I see the new teacher on campus.",
    highlightSlot: 2,
    pos: [-1.6, 0, -2.0],
    height: 4.1,
    color: "#3B82F6",
  },
  {
    id: "dativ",
    label: "Dativ",
    roleEn: "Indirect Object",
    questionCue: "To / For whom?",
    articles: "dem · der · dem",
    indefinite: "einem · einer · einem",
    sentence: ["Wir", "helfen", "dem Freund", "mit der Übung."],
    translationEn: "We help the friend with the exercise.",
    highlightSlot: 2,
    pos: [1.6, 0, -2.0],
    height: 4.6,
    color: "#8B5CF6",
  },
  {
    id: "genitiv",
    label: "Genitiv",
    roleEn: "Possession",
    questionCue: "Whose?",
    articles: "des · der · des",
    indefinite: "eines · einer · eines",
    sentence: ["Heute", "leuchtet", "das Dach des Hauses", "in Gold."],
    translationEn: "Today the roof of the building shines in gold.",
    highlightSlot: 2,
    pos: [4.8, 0, 1.2],
    height: 5.1,
    color: "#D7B56D",
  },
];

/**
 * 3D Interactive Grammar Chamber with Smooth Educational Animations:
 * - Animated 3D Case Pillars with pulsing energy rings, elevation lift & clear English question cues
 * - Travelling energy arc connecting the active Case Pillar directly to the highlighted German noun
 * - True 3D animated V2 Word-Order Swap: Pos 1 & Mittelfeld smoothly arc past each other while
 *   Verb (Pos 2) stays locked glowing inside a spinning golden V2 ring!
 * - Bottom-left user-friendly 3D Controls Bar with Case switcher, Swap V2, Auto-Demo & German audio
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
  const [autoDemo, setAutoDemo] = useState(false);

  useEffect(() => {
    if (!autoDemo || reducedMotion) return;
    const id = window.setInterval(() => {
      setSwapped((s) => !s);
    }, 3800);
    return () => window.clearInterval(id);
  }, [autoDemo, reducedMotion]);

  const activeWords: [string, string, string, string] = swapped
    ? [focused.sentence[2], focused.sentence[1], focused.sentence[0], focused.sentence[3]]
    : focused.sentence;

  const targetSlotX =
    focused.highlightSlot === 0
      ? swapped
        ? 1.15
        : -3.3
      : swapped
        ? -3.3
        : 1.15;

  const handleToggleOrder = () => {
    AudioManager.playCue("select");
    setSwapped((s) => {
      const next = !s;
      const nextWords = next
        ? [focused.sentence[2], focused.sentence[1], focused.sentence[0], focused.sentence[3]]
        : focused.sentence;
      AudioManager.speakGerman(nextWords.join(" "));
      return next;
    });
  };

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.16}
        camera={{ fov: 46, near: 0.1, far: 120, position: [0, 6.2, 12.2] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 16, 48]} />
        <ambientLight intensity={0.54} color="#CBD5E1" />
        <directionalLight position={[8, 14, 10]} intensity={1.55} color="#F4F7FB" />
        <pointLight
          position={[focused.pos[0], focused.height + 2.4, focused.pos[2]]}
          intensity={2.6}
          color={focused.color}
          distance={20}
        />

        {/* Deep Emerald Architectural Chamber Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <circleGeometry args={[14, 48]} />
          <meshStandardMaterial color="#0D241C" roughness={0.5} metalness={0.38} />
        </mesh>

        <Stars
          radius={55}
          depth={30}
          count={quality === "low" ? 250 : 750}
          factor={2.2}
          fade
          speed={reducedMotion ? 0 : 0.55}
        />

        {!reducedMotion && (
          <Sparkles
            count={quality === "low" ? 30 : 75}
            scale={[18, 9, 16]}
            position={[0, 4.2, 0]}
            size={2.3}
            speed={0.5}
            color="#5EEAD4"
          />
        )}

        {/* Animated Concentric Chamber Rings */}
        <ChamberRings accent={focused.color} reducedMotion={reducedMotion} />

        {/* 4 Animated Clickable German Case Pillars */}
        {CASE_PILLARS.map((pillar) => (
          <CasePillarMesh
            key={pillar.id}
            pillar={pillar}
            selected={pillar.id === activeCase}
            reducedMotion={reducedMotion}
            onSelect={() => {
              onSelectCase(pillar.id);
              AudioManager.speakGerman(pillar.sentence.join(" "));
            }}
          />
        ))}

        {/* Live Animated Energy Arc connecting Selected Case Pillar → Highlighted Sentence Slot */}
        <CaseEnergyStream
          from={[focused.pos[0], focused.height + 0.6, focused.pos[2]]}
          to={[targetSlotX, 2.45, 2.4]}
          color={focused.color}
          reducedMotion={reducedMotion}
        />

        {/* Animated 3D Satzklammer & V2 Verb-Lock Sentence Bridge */}
        <AnimatedSentenceBridge
          reducedMotion={reducedMotion}
          accent={focused.color}
          pillar={focused}
          swapped={swapped}
          onToggleOrder={handleToggleOrder}
        />

        <CameraController
          target={[focused.pos[0] * 0.24, 2.45, 0.2]}
          distance={12.8}
          polar={1.15}
          autoOrbitSpeed={reducedMotion ? 0 : 0.055}
          reducedMotion={reducedMotion}
          minDistance={7.5}
          maxDistance={20}
        />

        {quality !== "low" && <CinemaPostProcessing bloom vignette />}
      </SceneCanvas>

      {/* User-Friendly Bottom-Left 3D Grammar Clarity & Animation Controls */}
      <div className="pointer-events-auto absolute bottom-16 left-3 z-20 hidden max-w-md flex-col gap-2 rounded-2xl border border-violet-400/35 bg-[#0B0E14]/90 p-2.5 text-[#F4F7FB] shadow-2xl backdrop-blur-md sm:flex">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.14em] text-[#A78BFA] uppercase">
            3D V2 Satzklammer · {focused.label} ({focused.roleEn})
          </span>
          <button
            type="button"
            onClick={() => AudioManager.speakGerman(activeWords.join(" "))}
            className="cursor-pointer rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/35"
          >
            Hear DE
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {CASE_PILLARS.map((p) => {
            const isSel = p.id === activeCase;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectCase(p.id);
                  AudioManager.speakGerman(p.sentence.join(" "));
                }}
                className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-transform hover:scale-105"
                style={{
                  borderColor: isSel ? p.color : "rgba(255,255,255,0.16)",
                  backgroundColor: isSel ? p.color : "rgba(255,255,255,0.05)",
                  color: isSel ? "#0B0E14" : "#DCE7F8",
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleOrder}
            className="cursor-pointer rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-[#F4F7FB] hover:bg-amber-500/35"
          >
            ⇄ Swap Pos 1 ↔ Mittelfeld ({swapped ? "Inverted" : "Standard"})
          </button>
          <button
            type="button"
            onClick={() => {
              AudioManager.playCue("transition");
              setAutoDemo((a) => !a);
            }}
            className="cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-semibold"
            style={{
              borderColor: autoDemo ? "#38BDF8" : "rgba(255,255,255,0.2)",
              backgroundColor: autoDemo ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.06)",
              color: autoDemo ? "#E0F2FE" : "#DCE7F8",
            }}
          >
            {autoDemo ? "Stop V2 Demo" : "Auto-Animate V2"}
          </button>
        </div>

        <p className="text-[10px] leading-snug text-[#9AA7BD]">
          <strong className="text-[#D7B56D]">Golden Rule:</strong> Watch{" "}
          <span className="font-semibold text-[#F4F7FB]">“{focused.sentence[1]}”</span> stay locked
          in <span className="text-[#D7B56D]">Position 2</span> while other blocks glide around it!
        </p>
      </div>
    </div>
  );
}

function ChamberRings({ accent, reducedMotion }: { accent: string; reducedMotion: boolean }) {
  const outerRef = useRef<Mesh>(null);
  const innerRef = useRef<Mesh>(null);
  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (outerRef.current) outerRef.current.rotation.z += dt * 0.14;
    if (innerRef.current) {
      innerRef.current.rotation.z -= dt * 0.22;
      const s = 1 + Math.sin(state.clock.elapsedTime * 1.6) * 0.03;
      innerRef.current.scale.set(s, s, 1);
    }
  });
  return (
    <group>
      <mesh ref={outerRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[5.5, 5.78, 64]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.45} />
      </mesh>
      <mesh ref={innerRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[3.2, 3.36, 48]} />
        <meshBasicMaterial color={accent} transparent opacity={0.4} />
      </mesh>
    </group>
  );
}

function CasePillarMesh({
  pillar,
  selected,
  reducedMotion,
  onSelect,
}: {
  pillar: CasePillarSpec;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<Group>(null);
  const crownRef = useRef<Mesh>(null);
  const haloRef = useRef<Mesh>(null);
  const orbitRef = useRef<Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (groupRef.current) {
      const targetY = selected ? 0.22 : hovered ? 0.1 : 0;
      const targetScale = selected ? 1.06 : hovered ? 1.03 : 1;
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-8 * dt);
      groupRef.current.position.y = MathUtils.lerp(groupRef.current.position.y, targetY, alpha);
      const s = MathUtils.lerp(groupRef.current.scale.x, targetScale, alpha);
      groupRef.current.scale.set(s, s, s);
    }

    if (!reducedMotion && crownRef.current) {
      crownRef.current.rotation.y = t * (selected ? 1.6 : 0.7);
      crownRef.current.position.y =
        pillar.height + 0.65 + Math.sin(t * 2.5 + pillar.pos[0]) * 0.14;
    }

    if (!reducedMotion && orbitRef.current) {
      orbitRef.current.rotation.z = t * 1.1;
      orbitRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 1.4) * 0.25;
    }

    if (!reducedMotion && haloRef.current) {
      const p = selected ? 1 + Math.sin(t * 3.0) * 0.09 : 1;
      haloRef.current.scale.set(p, p, 1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={pillar.pos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        if (typeof document !== "undefined") document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      <mesh position={[0, pillar.height / 2, 0]}>
        <cylinderGeometry args={[0.72, 0.88, pillar.height, 8]} />
        <meshStandardMaterial
          color={selected ? "#1E293B" : "#151923"}
          metalness={0.68}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0, pillar.height + 0.12, 0]}>
        <cylinderGeometry args={[0.84, 0.84, 0.2, 16]} />
        <meshStandardMaterial
          color={pillar.color}
          emissive={pillar.color}
          emissiveIntensity={selected ? 1.35 : 0.42}
        />
      </mesh>

      {/* Floating Rotating Crown Crystal */}
      <mesh ref={crownRef} position={[0, pillar.height + 0.65, 0]}>
        <octahedronGeometry args={[selected ? 0.34 : 0.22, 0]} />
        <meshStandardMaterial
          color={pillar.color}
          emissive={pillar.color}
          emissiveIntensity={selected ? 1.5 : 0.6}
        />
      </mesh>

      {/* Orbiting Halo around Active Pillar */}
      {selected && (
        <mesh ref={orbitRef} position={[0, pillar.height + 0.65, 0]}>
          <torusGeometry args={[0.92, 0.035, 12, 32]} />
          <meshBasicMaterial color="#F4F7FB" transparent opacity={0.85} />
        </mesh>
      )}

      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[1.05, 1.3, 32]} />
        <meshBasicMaterial
          color={pillar.color}
          transparent
          opacity={selected ? 0.95 : hovered ? 0.6 : 0.28}
        />
      </mesh>

      {/* Rich Clarity 3D Pillar Sign with English Question Cue & Indefinite Articles */}
      <Html position={[0, pillar.height + 1.55, 0]} center zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className="cursor-pointer rounded-xl border px-3 py-1.5 text-center shadow-xl backdrop-blur-md transition-transform hover:scale-105"
          style={{
            backgroundColor: selected ? pillar.color : "rgba(11,14,20,0.9)",
            borderColor: pillar.color,
            color: selected ? "#0B0E14" : "#F4F7FB",
          }}
        >
          <span className="block text-[11px] font-bold">
            {pillar.label} · {pillar.roleEn}
          </span>
          <span className="block text-[9px] font-medium opacity-85">{pillar.questionCue}</span>
          <span className="mt-0.5 block font-mono text-[9px] font-semibold">
            {pillar.articles}
          </span>
          {selected && (
            <span className="block font-mono text-[8px] opacity-85">{pillar.indefinite}</span>
          )}
        </button>
      </Html>
    </group>
  );
}

function CaseEnergyStream({
  from,
  to,
  color,
  reducedMotion,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  reducedMotion: boolean;
}) {
  const orbRefs = useRef<(Mesh | null)[]>([]);
  const dots = useMemo(() => {
    const start = new Vector3(...from);
    const end = new Vector3(...to);
    const arr: [number, number, number][] = [];
    for (let i = 1; i <= 9; i++) {
      const t = i / 10;
      const p = new Vector3().lerpVectors(start, end, t);
      p.y += Math.sin(t * Math.PI) * 1.25;
      arr.push([p.x, p.y, p.z]);
    }
    return arr;
  }, [from, to]);

  useFrame((state) => {
    if (reducedMotion) return;
    orbRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const t = (state.clock.elapsedTime * 0.65 + idx * 0.33) % 1;
      mesh.position.set(
        MathUtils.lerp(from[0], to[0], t),
        MathUtils.lerp(from[1], to[1], t) + Math.sin(t * Math.PI) * 1.25,
        MathUtils.lerp(from[2], to[2], t),
      );
    });
  });

  return (
    <group>
      {dots.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.06, 6, 6]} />
          <meshBasicMaterial color={color} transparent opacity={0.45} />
        </mesh>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          ref={(el) => {
            orbRefs.current[i] = el;
          }}
          position={from}
        >
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.9} />
        </mesh>
      ))}
    </group>
  );
}

function AnimatedSentenceBridge({
  reducedMotion,
  accent,
  pillar,
  swapped,
  onToggleOrder,
}: {
  reducedMotion: boolean;
  accent: string;
  pillar: CasePillarSpec;
  swapped: boolean;
  onToggleOrder: () => void;
}) {
  const bridgeRef = useRef<Group>(null);
  const block0Ref = useRef<Group>(null);
  const block2Ref = useRef<Group>(null);
  const verbRingRef = useRef<Mesh>(null);
  const animProgress = useRef(swapped ? 1 : 0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    if (!reducedMotion && bridgeRef.current) {
      bridgeRef.current.position.y = 2.35 + Math.sin(t * 1.4) * 0.12;
    }

    // Smooth curved 3D swap animation between Slot 0 (x=-3.3) and Slot 2 (x=+1.15)
    const targetP = swapped ? 1 : 0;
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-5.5 * dt);
    animProgress.current = MathUtils.lerp(animProgress.current, targetP, alpha);
    const p = animProgress.current;
    const arcLift = Math.sin(p * Math.PI);

    if (block0Ref.current) {
      block0Ref.current.position.set(
        MathUtils.lerp(-3.3, 1.15, p),
        arcLift * 0.72,
        arcLift * 0.85,
      );
    }
    if (block2Ref.current) {
      block2Ref.current.position.set(
        MathUtils.lerp(1.15, -3.3, p),
        -arcLift * 0.45,
        -arcLift * 0.75,
      );
    }

    if (!reducedMotion && verbRingRef.current) {
      verbRingRef.current.rotation.z = t * (1.2 + arcLift * 3.5);
      const scale = 1 + arcLift * 0.22;
      verbRingRef.current.scale.set(scale, scale, 1);
    }
  });

  const displayWords: [string, string, string, string] = swapped
    ? [pillar.sentence[2], pillar.sentence[1], pillar.sentence[0], pillar.sentence[3]]
    : pillar.sentence;

  const isBlock0Highlighted = pillar.highlightSlot === 0;
  const isBlock2Highlighted = pillar.highlightSlot === 2;

  return (
    <group ref={bridgeRef} position={[0, 2.35, 2.4]}>
      {/* Clarity Sentence Banner Floating Above Bridge */}
      <Html position={[0, 1.45, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-2xl border border-white/15 bg-[#0B0E14]/92 px-3.5 py-1.5 text-center shadow-2xl backdrop-blur-md">
          <p lang="de" className="text-xs font-semibold whitespace-nowrap text-[#F4F7FB]">
            {displayWords.join(" ")}
          </p>
          <p className="text-[10px] whitespace-nowrap text-[#9AA7BD]">
            “{pillar.translationEn}” ·{" "}
            <span className="font-semibold text-[#D7B56D]">
              {swapped ? "Inverted (V2 Lock Active)" : "Standard Order (Subject First)"}
            </span>
          </p>
        </div>
      </Html>

      {/* Block 0: Subject / Original Pos 1 — Animates along top arc to Mittelfeld */}
      <group ref={block0Ref} position={[-3.3, 0, 0]} onClick={onToggleOrder}>
        <SentenceBlockMesh
          role={swapped ? "Mittelfeld" : "Pos 1"}
          word={pillar.sentence[0]}
          color={isBlock0Highlighted ? accent : "#38BDF8"}
          highlighted={isBlock0Highlighted}
          onClick={onToggleOrder}
        />
      </group>

      {/* Block 1: Verb (Pos 2) — Locked in Place with Golden V2 Ring */}
      <group position={[-1.1, 0, 0]} onClick={onToggleOrder}>
        <mesh ref={verbRingRef} position={[0, 0, -0.05]}>
          <torusGeometry args={[1.15, 0.045, 14, 36]} />
          <meshBasicMaterial color="#D7B56D" transparent opacity={0.85} />
        </mesh>
        <SentenceBlockMesh
          role="Verb · LOCKED Pos 2"
          word={pillar.sentence[1]}
          color="#D7B56D"
          highlighted
          onClick={onToggleOrder}
        />
      </group>

      {/* Block 2: Object / Time — Animates along lower arc to Pos 1 */}
      <group ref={block2Ref} position={[1.15, 0, 0]} onClick={onToggleOrder}>
        <SentenceBlockMesh
          role={swapped ? "Pos 1 (Focus)" : "Mittelfeld"}
          word={pillar.sentence[2]}
          color={isBlock2Highlighted ? accent : "#8B5CF6"}
          highlighted={isBlock2Highlighted}
          onClick={onToggleOrder}
        />
      </group>

      {/* Block 3: Satzende */}
      <group position={[3.4, 0, 0]} onClick={onToggleOrder}>
        <SentenceBlockMesh
          role="Satzende"
          word={pillar.sentence[3]}
          color="#D7B56D"
          highlighted={false}
          onClick={onToggleOrder}
        />
      </group>

      {/* Satzklammer Top Bracket Bar */}
      <mesh position={[1.15, 0.92, 0]}>
        <boxGeometry args={[4.5, 0.08, 0.08]} />
        <meshBasicMaterial color={accent} />
      </mesh>
    </group>
  );
}

function SentenceBlockMesh({
  role,
  word,
  color,
  highlighted,
  onClick,
}: {
  role: string;
  word: string;
  color: string;
  highlighted: boolean;
  onClick: () => void;
}) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[1.92, 0.76, 0.48]} />
        <meshStandardMaterial
          color="#151923"
          emissive={color}
          emissiveIntensity={highlighted ? 0.65 : 0.35}
          metalness={0.5}
          roughness={0.24}
        />
      </mesh>
      <Html position={[0, 0, 0.3]} center zIndexRange={[10, 0]}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
          className="cursor-pointer rounded-lg border bg-[#0B0E14]/92 px-2.5 py-1 text-center whitespace-nowrap text-[#F4F7FB] shadow-lg backdrop-blur-md transition-transform hover:scale-105"
          style={{ borderColor: highlighted ? color : "rgba(255,255,255,0.22)" }}
        >
          <span
            className="block text-[9px] font-bold tracking-wider uppercase"
            style={{ color }}
          >
            {role}
          </span>
          <span lang="de" className="block text-xs font-semibold">
            {word}
          </span>
        </button>
      </Html>
    </group>
  );
}
