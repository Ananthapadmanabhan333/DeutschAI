"use client";

import { Html, Sparkles } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { MathUtils, type Group, type Mesh, type MeshStandardMaterial } from "three";

import { CinemaPostProcessing } from "@/components/three/cinema-postprocessing";
import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { AudioManager, EnvironmentManager, type ApartmentVocabObject } from "@/lib/universe";

export interface VocabApartmentSceneProps {
  objects: readonly ApartmentVocabObject[];
  selectedId: string;
  onSelectObject: (obj: ApartmentVocabObject) => void;
  activeEnvironment?: ApartmentVocabObject["environment"];
  onChangeEnvironment?: (env: ApartmentVocabObject["environment"]) => void;
  onQuizResult?: (obj: ApartmentVocabObject, correct: boolean) => void;
}

const ROOM_TABS: { id: ApartmentVocabObject["environment"]; label: string }[] = [
  { id: "apartment", label: "Apartment" },
  { id: "food", label: "Café" },
  { id: "transport", label: "Transit" },
  { id: "education", label: "Study" },
  { id: "shopping", label: "Shop" },
  { id: "healthcare", label: "Clinic" },
];

function genderMeta(article: ApartmentVocabObject["article"]) {
  if (article === "der") return { color: "#38BDF8", label: "Masculine (der)" };
  if (article === "die") return { color: "#A78BFA", label: "Feminine (die)" };
  return { color: "#D7B56D", label: "Neuter (das)" };
}

/**
 * 3D Vocabulary Apartment & Interactive Multi-Room Environments:
 * - Real per-object 3D animations: door swings on its hinge, chair swivels, lamp illuminates with
 *   a pulsing warm cone, book levitates & tilts, coffee steams, and selected objects shine under
 *   a gentle gender-coded spotlight beam with dual rotating orbital halos.
 * - Crystal-clear bottom-left 3D Gender Color Legend, Room Switcher, Prev/Next & Auto-Tour controls.
 * - Enriched in-world 3D Hologram Card with DE + EN example sentences, plural, CEFR & article quiz.
 */
export default function VocabApartmentScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  objects,
  selectedId,
  onSelectObject,
  activeEnvironment,
  onChangeEnvironment,
  onQuizResult,
}: SceneProps & VocabApartmentSceneProps) {
  const sky = EnvironmentManager.skyForRealm("vocab-apartment");
  const selected = objects.find((o) => o.id === selectedId) ?? objects[0];
  const [touring, setTouring] = useState(false);

  useEffect(() => {
    if (!touring || reducedMotion || objects.length <= 1) return;
    const timer = window.setInterval(() => {
      const idx = objects.findIndex((o) => o.id === selectedId);
      const next = objects[(idx + 1) % objects.length];
      if (next) onSelectObject(next);
    }, 4600);
    return () => window.clearInterval(timer);
  }, [touring, reducedMotion, objects, selectedId, onSelectObject]);

  const target: [number, number, number] = selected
    ? [
        selected.position[0] * 0.52,
        Math.max(0.95, selected.position[1]),
        selected.position[2] * 0.52,
      ]
    : [0, 1, 0];

  const selectedMeta = selected ? genderMeta(selected.article) : genderMeta("der");

  const stepObject = (delta: number) => {
    if (objects.length === 0) return;
    setTouring(false);
    const idx = Math.max(
      0,
      objects.findIndex((o) => o.id === selectedId),
    );
    const next = objects[(idx + delta + objects.length) % objects.length];
    if (next) onSelectObject(next);
  };

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.16}
        camera={{ fov: 46, near: 0.1, far: 100, position: [0, 5.4, 8.8] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 14, 42]} />
        <ambientLight intensity={0.58} color="#E2E8F0" />
        <directionalLight position={[6, 12, 8]} intensity={1.55} color="#F4D6A0" />
        <pointLight position={[-5, 6, 4]} intensity={1.25} color="#3B82F6" distance={22} />
        {selected && (
          <pointLight
            position={[selected.position[0], selected.position[1] + 2.6, selected.position[2]]}
            intensity={2.6}
            color={selectedMeta.color}
            distance={14}
          />
        )}

        {/* Architectural Emerald Apartment Floor, Subtle Rug & Open Cutaway Walls */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[10, 8]} />
          <meshStandardMaterial color="#102920" roughness={0.62} metalness={0.24} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.4]}>
          <planeGeometry args={[4.4, 3.0]} />
          <meshStandardMaterial color="#173C30" roughness={0.85} metalness={0.08} />
        </mesh>
        <mesh position={[0, 1.8, -3.1]}>
          <boxGeometry args={[10, 3.6, 0.2]} />
          <meshStandardMaterial color="#0D221B" roughness={0.78} />
        </mesh>
        <mesh position={[-3.7, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.6, 6.4]} />
          <meshStandardMaterial color="#0B1D17" roughness={0.82} />
        </mesh>
        {!reducedMotion && (
          <Sparkles
            count={quality === "low" ? 20 : 55}
            scale={[9, 4, 7]}
            position={[0, 2.0, 0]}
            size={2.0}
            speed={0.35}
            color="#EAC36F"
          />
        )}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[4.4, 4.52, 4]} />
          <meshBasicMaterial color={selectedMeta.color} transparent opacity={0.34} />
        </mesh>

        {/* Soft Floating Ambient Dust Motes */}
        <RoomDustMotes count={quality === "low" ? 18 : 38} reducedMotion={reducedMotion} />

        {/* Interactive Animated 3D Vocabulary Objects + In-World 3D Hologram Cards */}
        {objects.map((obj) => (
          <VocabObjectMesh
            key={obj.id}
            obj={obj}
            selected={obj.id === selectedId}
            reducedMotion={reducedMotion}
            onSelect={() => {
              setTouring(false);
              onSelectObject(obj);
            }}
            onQuizResult={onQuizResult}
          />
        ))}

        <CameraController
          target={target}
          distance={8.6}
          polar={1.12}
          autoOrbitSpeed={reducedMotion ? 0 : touring ? 0.12 : 0.045}
          reducedMotion={reducedMotion}
          minDistance={5}
          maxDistance={15}
        />

        {quality !== "low" && <CinemaPostProcessing bloom vignette />}
      </SceneCanvas>

      {/* User-Friendly Bottom-Left 3D Gender Legend, Room Switcher & Object Tour Controls */}
      <div className="pointer-events-auto absolute bottom-16 left-3 z-20 hidden max-w-md flex-col gap-2 rounded-2xl border border-sky-400/30 bg-[#0B0E14]/90 p-2.5 text-[#F4F7FB] shadow-2xl backdrop-blur-md sm:flex">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.14em] text-[#38BDF8] uppercase">
            3D Interactive Objects · {objects.length} Items
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepObject(-1)}
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#DCE7F8] hover:border-sky-400"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => stepObject(1)}
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#DCE7F8] hover:border-sky-400"
            >
              Next →
            </button>
            <button
              type="button"
              onClick={() => {
                AudioManager.playCue("transition");
                setTouring((t) => !t);
              }}
              className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[10px] font-semibold"
              style={{
                borderColor: touring ? "#38BDF8" : "rgba(255,255,255,0.2)",
                backgroundColor: touring ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.06)",
                color: touring ? "#E0F2FE" : "#DCE7F8",
              }}
            >
              {touring ? "Pause Tour" : "Auto-Tour"}
            </button>
          </div>
        </div>

        {/* Crystal-Clear Gender Color Legend */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[#38BDF8]">
            <span className="size-1.5 rounded-full bg-[#38BDF8]" />
            der · Masculine
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[#A78BFA]">
            <span className="size-1.5 rounded-full bg-[#A78BFA]" />
            die · Feminine
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[#D7B56D]">
            <span className="size-1.5 rounded-full bg-[#D7B56D]" />
            das · Neuter
          </span>
        </div>

        {onChangeEnvironment && (
          <div className="flex flex-wrap items-center gap-1">
            {ROOM_TABS.map((room) => {
              const isAct = (activeEnvironment ?? "apartment") === room.id;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setTouring(false);
                    AudioManager.playCue("transition");
                    onChangeEnvironment(room.id);
                  }}
                  className="cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors"
                  style={{
                    borderColor: isAct ? "#38BDF8" : "rgba(255,255,255,0.14)",
                    backgroundColor: isAct ? "rgba(56,189,248,0.22)" : "rgba(255,255,255,0.04)",
                    color: isAct ? "#F4F7FB" : "#9AA7BD",
                  }}
                >
                  {room.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function RoomDustMotes({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const groupRef = useRef<Group>(null);
  const motes = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const x = ((i * 37) % 80) / 10 - 4;
      const y = 0.6 + ((i * 23) % 26) / 10;
      const z = ((i * 19) % 58) / 10 - 2.9;
      arr.push([x, y, z]);
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = Math.sin(t * 0.7) * 0.18;
    groupRef.current.rotation.y = Math.sin(t * 0.25) * 0.08;
  });

  return (
    <group ref={groupRef}>
      {motes.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.032, 6, 6]} />
          <meshBasicMaterial
            color={idx % 3 === 0 ? "#F4D6A0" : idx % 3 === 1 ? "#38BDF8" : "#A78BFA"}
            transparent
            opacity={0.55}
          />
        </mesh>
      ))}
    </group>
  );
}

function VocabObjectMesh({
  obj,
  selected,
  reducedMotion,
  onSelect,
  onQuizResult,
}: {
  obj: ApartmentVocabObject;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
  onQuizResult?: (obj: ApartmentVocabObject, correct: boolean) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [guess, setGuess] = useState<string | null>(null);
  const [celebrateTimer, setCelebrateTimer] = useState(0);

  const objectRef = useRef<Group>(null);
  const doorPivotRef = useRef<Group>(null);
  const haloRef = useRef<Mesh>(null);
  const outerHaloRef = useRef<Mesh>(null);
  const lampConeMatRef = useRef<MeshStandardMaterial>(null);
  const windowGlassMatRef = useRef<MeshStandardMaterial>(null);
  const steamRef = useRef<Group>(null);

  const meta = genderMeta(obj.article);
  const articleColor = meta.color;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const alpha = reducedMotion ? 1 : 1 - Math.exp(-7.5 * dt);

    // Per-object lively animations
    if (objectRef.current) {
      const targetScale = selected ? 1.07 : hovered ? 1.035 : 1;
      const s = MathUtils.lerp(objectRef.current.scale.x, targetScale, alpha);
      objectRef.current.scale.set(s, s, s);

      if (!reducedMotion) {
        if (obj.shape === "book") {
          const targetLift = selected ? 0.36 + Math.sin(t * 2.6) * 0.08 : hovered ? 0.14 : 0;
          objectRef.current.position.y = MathUtils.lerp(
            objectRef.current.position.y,
            targetLift,
            alpha,
          );
          objectRef.current.rotation.y = MathUtils.lerp(
            objectRef.current.rotation.y,
            selected ? Math.sin(t * 1.4) * 0.35 : 0,
            alpha,
          );
          objectRef.current.rotation.z = MathUtils.lerp(
            objectRef.current.rotation.z,
            selected ? 0.14 : 0,
            alpha,
          );
        } else if (obj.shape === "chair") {
          const targetYaw = selected ? 0.48 + Math.sin(t * 1.6) * 0.16 : hovered ? 0.22 : 0;
          objectRef.current.rotation.y = MathUtils.lerp(
            objectRef.current.rotation.y,
            targetYaw,
            alpha,
          );
          const lift = selected ? 0.08 + Math.sin(t * 2.4) * 0.03 : 0;
          objectRef.current.position.y = MathUtils.lerp(objectRef.current.position.y, lift, alpha);
        } else if (obj.shape !== "door" && obj.shape !== "window") {
          const lift = selected ? 0.08 + Math.sin(t * 2.2) * 0.04 : hovered ? 0.04 : 0;
          objectRef.current.position.y = MathUtils.lerp(objectRef.current.position.y, lift, alpha);
        }
      }
    }

    // Smooth hinge swing animation for Die Tür (door)
    if (doorPivotRef.current) {
      const targetAngle = selected ? -0.68 : hovered ? -0.22 : 0;
      doorPivotRef.current.rotation.y = MathUtils.lerp(
        doorPivotRef.current.rotation.y,
        targetAngle,
        alpha,
      );
    }

    // Warm breathing glow for Die Lampe
    if (!reducedMotion && lampConeMatRef.current) {
      lampConeMatRef.current.emissiveIntensity =
        (selected ? 1.45 : 0.72) + Math.sin(t * 3.1) * (selected ? 0.28 : 0.1);
    }

    // Sky shimmer for Das Fenster
    if (!reducedMotion && windowGlassMatRef.current) {
      windowGlassMatRef.current.emissiveIntensity =
        (selected ? 0.95 : 0.42) + Math.sin(t * 2.1) * 0.14;
    }

    // Rising animated steam puffs for Der Kaffee
    if (!reducedMotion && steamRef.current) {
      steamRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.7 + idx * 0.33) % 1;
        child.position.y = 0.35 + cycle * 0.65;
        child.position.x = Math.sin(t * 2.5 + idx) * 0.06;
        const sc = 0.5 + (1 - cycle) * 0.7;
        child.scale.set(sc, sc, sc);
      });
    }

    // Dual counter-rotating gender floor rings + celebrate burst
    if (!reducedMotion && haloRef.current) {
      haloRef.current.rotation.z = t * (selected ? 1.45 : 0.65);
    }
    if (!reducedMotion && outerHaloRef.current) {
      outerHaloRef.current.rotation.z = -t * 0.95;
      const pulse = 1 + Math.sin(t * 3.2) * 0.07 + (celebrateTimer > 0 ? 0.18 : 0);
      outerHaloRef.current.scale.set(pulse, pulse, 1);
    }
    if (celebrateTimer > 0) {
      setCelebrateTimer((prev) => Math.max(0, prev - dt));
    }
  });

  const handleGuess = (art: ApartmentVocabObject["article"]) => {
    const correct = art === obj.article;
    setGuess(art);
    AudioManager.playCue(correct ? "correct" : "error");
    if (correct) {
      setCelebrateTimer(1.2);
      AudioManager.speakGerman(`${obj.article} ${obj.lemma}`);
    }
    onQuizResult?.(obj, correct);
  };

  return (
    <group
      position={obj.position}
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
      {/* Animated Sculpted 3D Object Mesh */}
      <group ref={objectRef}>
        {obj.shape === "table" ? (
          <group>
            <mesh position={[0, 0.38, 0]}>
              <boxGeometry args={[2.15, 0.13, 1.3]} />
              <meshStandardMaterial color={obj.color} roughness={0.4} metalness={0.18} />
            </mesh>
            {[
              [-0.92, -0.04, -0.52],
              [0.92, -0.04, -0.52],
              [-0.92, -0.04, 0.52],
              [0.92, -0.04, 0.52],
            ].map((leg, idx) => (
              <mesh key={idx} position={leg as [number, number, number]}>
                <cylinderGeometry args={[0.055, 0.055, 0.84, 10]} />
                <meshStandardMaterial color="#1E2433" metalness={0.72} roughness={0.28} />
              </mesh>
            ))}
          </group>
        ) : obj.shape === "chair" ? (
          <group>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.7, 0.11, 0.7]} />
              <meshStandardMaterial color={obj.color} roughness={0.48} />
            </mesh>
            <mesh position={[-0.29, 0.44, 0]}>
              <boxGeometry args={[0.1, 0.8, 0.7]} />
              <meshStandardMaterial color={obj.color} roughness={0.48} />
            </mesh>
            <mesh position={[0, -0.26, 0]}>
              <cylinderGeometry args={[0.06, 0.28, 0.48, 12]} />
              <meshStandardMaterial color="#1E2433" metalness={0.7} roughness={0.3} />
            </mesh>
          </group>
        ) : obj.shape === "lamp" ? (
          <group>
            <mesh position={[0, -0.95, 0]}>
              <cylinderGeometry args={[0.32, 0.36, 0.12, 20]} />
              <meshStandardMaterial color="#1E2433" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 1.72, 12]} />
              <meshStandardMaterial color="#D7B56D" metalness={0.85} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.8, 0]}>
              <coneGeometry args={[0.38, 0.54, 20]} />
              <meshStandardMaterial
                ref={lampConeMatRef}
                color="#D7B56D"
                emissive="#F4D6A0"
                emissiveIntensity={selected ? 1.45 : 0.72}
              />
            </mesh>
            {/* Subtle Warm Light Cone */}
            <mesh position={[0, -0.08, 0]}>
              <coneGeometry args={[0.92, 1.65, 20, 1, true]} />
              <meshBasicMaterial
                color="#F4D6A0"
                transparent
                opacity={selected ? 0.16 : 0.06}
                depthWrite={false}
              />
            </mesh>
          </group>
        ) : obj.shape === "window" ? (
          <group>
            <mesh>
              <boxGeometry args={[2.75, 1.8, 0.15]} />
              <meshStandardMaterial color="#1E2433" metalness={0.62} roughness={0.28} />
            </mesh>
            <mesh position={[0, 0, 0.085]}>
              <planeGeometry args={[2.44, 1.48]} />
              <meshStandardMaterial
                ref={windowGlassMatRef}
                color="#38BDF8"
                emissive="#38BDF8"
                emissiveIntensity={selected ? 0.9 : 0.42}
              />
            </mesh>
            {/* Window Mullion Crossbar */}
            <mesh position={[0, 0, 0.1]}>
              <boxGeometry args={[0.08, 1.52, 0.04]} />
              <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.1]}>
              <boxGeometry args={[2.48, 0.08, 0.04]} />
              <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        ) : obj.shape === "door" ? (
          <group position={[0, 0, -0.6]}>
            {/* Door Frame */}
            <mesh position={[0, 0, 0.6]}>
              <boxGeometry args={[0.24, 2.58, 1.32]} />
              <meshStandardMaterial color="#151923" roughness={0.6} transparent opacity={0.32} />
            </mesh>
            {/* Swinging Hinged Door Leaf */}
            <group ref={doorPivotRef} position={[0, 0, 0]}>
              <mesh position={[0, 0, 0.6]}>
                <boxGeometry args={[0.16, 2.48, 1.2]} />
                <meshStandardMaterial color={obj.color} roughness={0.44} metalness={0.26} />
              </mesh>
              <mesh position={[0.13, -0.05, 1.02]}>
                <sphereGeometry args={[0.075, 12, 12]} />
                <meshStandardMaterial color="#D7B56D" metalness={0.9} roughness={0.18} />
              </mesh>
            </group>
          </group>
        ) : obj.shape === "bed" ? (
          <group>
            {/* Bed Frame */}
            <mesh position={[0, -0.1, 0]}>
              <boxGeometry args={[1.85, 0.34, 2.25]} />
              <meshStandardMaterial color="#1E2433" roughness={0.5} metalness={0.35} />
            </mesh>
            {/* Headboard */}
            <mesh position={[0, 0.42, -1.06]}>
              <boxGeometry args={[1.9, 0.95, 0.14]} />
              <meshStandardMaterial color="#2A3347" roughness={0.55} />
            </mesh>
            {/* Mattress & Duvet */}
            <mesh position={[0, 0.14, 0.08]}>
              <boxGeometry args={[1.74, 0.24, 1.98]} />
              <meshStandardMaterial
                color={obj.color}
                emissive={selected ? articleColor : "#000000"}
                emissiveIntensity={selected ? 0.35 : 0}
                roughness={0.7}
              />
            </mesh>
            {/* Pillows */}
            <mesh position={[-0.42, 0.3, -0.72]}>
              <boxGeometry args={[0.68, 0.14, 0.42]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.85} />
            </mesh>
            <mesh position={[0.42, 0.3, -0.72]}>
              <boxGeometry args={[0.68, 0.14, 0.42]} />
              <meshStandardMaterial color="#E2E8F0" roughness={0.85} />
            </mesh>
          </group>
        ) : obj.shape === "book" ? (
          <group>
            {/* Book Cover */}
            <mesh>
              <boxGeometry args={[0.58, 0.14, 0.74]} />
              <meshStandardMaterial
                color={obj.color}
                emissive={selected ? "#D7B56D" : "#000000"}
                emissiveIntensity={selected ? 0.45 : 0}
                roughness={0.35}
                metalness={0.25}
              />
            </mesh>
            {/* Cream Pages Edge */}
            <mesh position={[0.02, 0, 0]}>
              <boxGeometry args={[0.52, 0.11, 0.68]} />
              <meshStandardMaterial color="#F8FAFC" roughness={0.8} />
            </mesh>
          </group>
        ) : obj.shape === "cup" ? (
          <group>
            <mesh>
              <cylinderGeometry args={[0.24, 0.2, 0.46, 20]} />
              <meshStandardMaterial color="#F4F7FB" roughness={0.28} metalness={0.1} />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.21, 0.21, 0.08, 18]} />
              <meshStandardMaterial color="#5C3A21" roughness={0.3} />
            </mesh>
            <mesh position={[0.26, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.12, 0.03, 10, 20]} />
              <meshStandardMaterial color="#D7B56D" metalness={0.6} roughness={0.25} />
            </mesh>
            <group ref={steamRef}>
              {[0, 1, 2].map((i) => (
                <mesh key={i} position={[0, 0.35 + i * 0.2, 0]}>
                  <sphereGeometry args={[0.06, 8, 8]} />
                  <meshBasicMaterial color="#E2E8F0" transparent opacity={0.45} />
                </mesh>
              ))}
            </group>
          </group>
        ) : obj.shape === "desk" ? (
          <group>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[2.1, 0.12, 1.0]} />
              <meshStandardMaterial color="#1E293B" roughness={0.4} metalness={0.3} />
            </mesh>
            {/* Glowing Study Monitor */}
            <mesh position={[0, 0.65, -0.25]}>
              <boxGeometry args={[0.92, 0.56, 0.06]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#38BDF8"
                emissiveIntensity={selected ? 0.95 : 0.45}
              />
            </mesh>
            <mesh position={[-0.92, -0.22, 0]}>
              <boxGeometry args={[0.1, 0.85, 0.9]} />
              <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0.92, -0.22, 0]}>
              <boxGeometry args={[0.1, 0.85, 0.9]} />
              <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        ) : (
          <mesh>
            <boxGeometry args={obj.size} />
            <meshStandardMaterial
              color={obj.color}
              emissive={selected ? articleColor : "#000000"}
              emissiveIntensity={selected ? 0.45 : 0.12}
              roughness={0.38}
              metalness={0.3}
            />
          </mesh>
        )}
      </group>

      {/* Soft Holographic Spotlight Beam on Selected Object */}
      {selected && (
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.42, 0.78, 2.8, 20, 1, true]} />
          <meshBasicMaterial
            color={celebrateTimer > 0 ? "#10B981" : articleColor}
            transparent
            opacity={0.12}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Gender-Coded Dual Rotating Holographic Floor Rings */}
      <mesh
        ref={haloRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -obj.position[1] + 0.04, 0]}
      >
        <ringGeometry args={[0.56, 0.72, 24]} />
        <meshBasicMaterial
          color={celebrateTimer > 0 ? "#10B981" : articleColor}
          transparent
          opacity={selected ? 0.95 : hovered ? 0.62 : 0.3}
        />
      </mesh>
      {selected && (
        <mesh
          ref={outerHaloRef}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, -obj.position[1] + 0.05, 0]}
        >
          <ringGeometry args={[0.84, 0.94, 32]} />
          <meshBasicMaterial
            color={celebrateTimer > 0 ? "#10B981" : "#F4F7FB"}
            transparent
            opacity={0.7}
          />
        </mesh>
      )}

      {/* In-World 3D Spatial German Label + Clear Interactive Hologram Inspector */}
      <Html position={[0, obj.size[1] * 0.65 + 0.65, 0]} center zIndexRange={[10, 0]}>
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap shadow-xl backdrop-blur-md transition-transform hover:scale-105"
            style={{
              backgroundColor: selected ? articleColor : "rgba(11,14,20,0.88)",
              borderColor: articleColor,
              color: selected ? "#0B0E14" : "#F4F7FB",
            }}
          >
            {obj.article} {obj.lemma}
          </button>

          {selected && (
            <div className="w-60 rounded-2xl border border-sky-400/50 bg-[#0B0E14]/95 p-3 text-left text-[#F4F7FB] shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between gap-1">
                <div>
                  <span className="text-xs font-bold text-[#F4F7FB]">{obj.meaningEn}</span>
                  <span
                    className="ml-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                    style={{ backgroundColor: `${articleColor}28`, color: articleColor }}
                  >
                    {meta.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    AudioManager.speakGerman(`${obj.article} ${obj.lemma}. ${obj.exampleDe}`);
                  }}
                  className="cursor-pointer rounded-full border border-sky-400/45 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/40"
                >
                  Speak
                </button>
              </div>
              <p lang="de" className="mt-1 text-[10px] text-[#9AA7BD]">
                Plural: <strong className="text-[#DCE7F8]">{obj.plural}</strong> · {obj.cefr}
              </p>
              <p lang="de" className="mt-1.5 text-[10px] font-medium text-[#F4F7FB]">
                “{obj.exampleDe}”
              </p>
              <p className="mt-0.5 text-[10px] italic text-[#9AA7BD]">“{obj.exampleEn}”</p>
              <div className="mt-2 flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  {(["der", "die", "das"] as const).map((art) => (
                    <button
                      key={art}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGuess(art);
                      }}
                      className="cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-bold transition-transform hover:scale-105"
                      style={{
                        borderColor:
                          guess === null
                            ? "rgba(255,255,255,0.22)"
                            : art === obj.article
                              ? "#10B981"
                              : guess === art
                                ? "#EF4444"
                                : "rgba(255,255,255,0.12)",
                        backgroundColor:
                          guess !== null && art === obj.article
                            ? "rgba(16,185,129,0.28)"
                            : "rgba(255,255,255,0.06)",
                      }}
                    >
                      {art}
                    </button>
                  ))}
                </div>
                {guess && (
                  <span
                    className="text-[10px] font-bold"
                    style={{ color: guess === obj.article ? "#34D399" : "#F87171" }}
                  >
                    {guess === obj.article ? "✓ Richtig! +15 XP" : `→ ${obj.article}`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}
