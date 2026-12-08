"use client";

import { Html, Sparkles, Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import { MathUtils, Vector3, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from "three";

import { CinemaPostProcessing } from "@/components/three/cinema-postprocessing";
import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { ACADEMY_COURSES } from "@/lib/academy-curriculum";
import type { CefrLevel } from "@/lib/api/queries";
import {
  AcademyManager,
  AudioManager,
  EnvironmentManager,
  type CampusBuildingSpec,
  type LearningRoomKind,
} from "@/lib/universe";

export interface AcademyCampusSceneProps {
  selectedLevel: CefrLevel;
  onSelectLevel: (level: CefrLevel) => void;
  onEnterRoom?: (room: LearningRoomKind, level: CefrLevel) => void;
}

const CEFR_META: Record<
  CefrLevel,
  { exam: string; hours: string; focus: string }
> = {
  A1: { exam: "Goethe A1", hours: "80–120h", focus: "Alphabet · Greetings · V2 Order" },
  A2: { exam: "Goethe A2", hours: "150–200h", focus: "Perfekt Past · Travel · Daily Life" },
  B1: { exam: "Goethe B1", hours: "300–400h", focus: "Nebensätze · Opinions · Formal Mail" },
  B2: { exam: "Goethe B2 / TestDaF", hours: "500–650h", focus: "Work · Konjunktiv II · Passiv" },
  C1: { exam: "DSH / C1 Hochschule", hours: "750–900h", focus: "Academic Style · Nominalstil" },
  C2: { exam: "Goethe C2 (GDS)", hours: "1000h+", focus: "Rhetoric · Idioms · Mastery" },
};

const LEVELS: CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

/**
 * 3D Academy Campus with Smooth Educational Animations & Clear CEFR Clarity:
 * - Animated A1 → C2 progression light-arches with travelling energy pulses
 * - Smoothly levitating, breathing pavilions with pulsing glass-floor waves & dual orbital halos
 * - Guided Campus Tour mode + user-friendly bottom-left 3D quick controls
 * - Rich in-world 3D building cards showing course counts, exam target, focus & room portals
 */
export default function AcademyCampusScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  selectedLevel,
  onSelectLevel,
  onEnterRoom,
}: SceneProps & AcademyCampusSceneProps) {
  const sky = EnvironmentManager.skyForRealm("academy");
  const focusBuilding = AcademyManager.byLevel(selectedLevel);
  const [touring, setTouring] = useState(false);

  const courseCounts = useMemo(() => {
    const counts: Record<CefrLevel, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
    for (const c of ACADEMY_COURSES) {
      counts[c.level] = (counts[c.level] ?? 0) + 1;
    }
    return counts;
  }, []);

  useEffect(() => {
    if (!touring || reducedMotion) return;
    const timer = window.setInterval(() => {
      const idx = LEVELS.indexOf(selectedLevel);
      const next = LEVELS[(idx + 1) % LEVELS.length]!;
      onSelectLevel(next);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [touring, reducedMotion, selectedLevel, onSelectLevel]);

  const cameraTarget: [number, number, number] = [
    focusBuilding.position[0] * 0.55,
    focusBuilding.height * 0.44 + 1.0,
    focusBuilding.position[2] * 0.55,
  ];

  const stepLevel = (delta: number) => {
    setTouring(false);
    const idx = LEVELS.indexOf(selectedLevel);
    const next = LEVELS[(idx + delta + LEVELS.length) % LEVELS.length]!;
    AudioManager.playCue("select");
    onSelectLevel(next);
  };

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.18}
        camera={{ fov: 46, near: 0.1, far: 180, position: [0, 14, 24] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 28, 92]} />
        <ambientLight intensity={0.52} color="#CBD5E1" />
        <directionalLight
          position={[18, 28, 16]}
          intensity={1.75}
          color={sky.key}
          castShadow={quality === "high"}
        />
        <pointLight position={[-14, 12, -10]} intensity={1.55} color={sky.rim} distance={48} />
        <pointLight position={[10, 10, 12]} intensity={1.3} color="#8B5CF6" distance={44} />
        <pointLight
          position={[focusBuilding.position[0], focusBuilding.height + 4, focusBuilding.position[2]]}
          intensity={2.4}
          color={focusBuilding.accentColor}
          distance={26}
        />

        {/* Illuminated Deep Forest Emerald Plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[34, 64]} />
          <meshStandardMaterial color="#0D241C" roughness={0.54} metalness={0.35} />
        </mesh>

        <Stars
          radius={70}
          depth={35}
          count={quality === "low" ? 300 : 900}
          factor={2.4}
          fade
          speed={reducedMotion ? 0 : 0.6}
        />

        {!reducedMotion && (
          <Sparkles
            count={quality === "low" ? 35 : 90}
            scale={[34, 14, 34]}
            position={[0, 6.5, 0]}
            size={2.6}
            speed={0.45}
            color="#EAC36F"
          />
        )}

        {/* Animated Orbital Academy Walkway Rings */}
        <AnimatedPlazaRings reducedMotion={reducedMotion} accentColor={focusBuilding.accentColor} />

        {/* Central Holographic Academy Monument */}
        <CampusCenterObelisk reducedMotion={reducedMotion} selectedLevel={selectedLevel} />

        {/* Animated A1 → C2 CEFR Progression Energy Pathways */}
        <CefrPathways
          selectedLevel={selectedLevel}
          reducedMotion={reducedMotion}
        />

        {/* 6 Distinct Animated CEFR Buildings (A1–C2) with Rich In-World Cards */}
        {AcademyManager.buildings.map((b) => (
          <CampusPavilion
            key={b.level}
            spec={b}
            courseCount={courseCounts[b.level]}
            selected={b.level === selectedLevel}
            reducedMotion={reducedMotion}
            onSelect={() => {
              setTouring(false);
              onSelectLevel(b.level);
            }}
            onEnterRoom={onEnterRoom}
          />
        ))}

        <CampusParticles count={quality === "low" ? 44 : 100} reducedMotion={reducedMotion} />

        <CameraController
          target={cameraTarget}
          distance={18.5}
          polar={1.06}
          autoOrbitSpeed={reducedMotion ? 0 : touring ? 0.14 : 0.055}
          reducedMotion={reducedMotion}
          minDistance={10}
          maxDistance={34}
        />

        {quality !== "low" && <CinemaPostProcessing bloom vignette />}
      </SceneCanvas>

      {/* User-Friendly Bottom-Left 3D Campus Guide & Quick Controls */}
      <div className="pointer-events-auto absolute bottom-16 left-3 z-20 hidden max-w-md flex-col gap-2 rounded-2xl border border-sky-400/30 bg-[#0B0E14]/88 p-2.5 text-[#F4F7FB] shadow-2xl backdrop-blur-md sm:flex">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.14em] text-[#D7B56D] uppercase">
            3D CEFR Pathway · {selectedLevel} Selected
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => stepLevel(-1)}
              className="cursor-pointer rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#DCE7F8] hover:border-sky-400"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() => stepLevel(1)}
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
              className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-colors"
              style={{
                borderColor: touring ? "#38BDF8" : "rgba(255,255,255,0.2)",
                backgroundColor: touring ? "rgba(56,189,248,0.25)" : "rgba(255,255,255,0.06)",
                color: touring ? "#E0F2FE" : "#DCE7F8",
              }}
            >
              {touring ? "Pause Tour" : "Auto-Tour"}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {LEVELS.map((lvl) => {
            const b = AcademyManager.byLevel(lvl);
            const isSel = lvl === selectedLevel;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => {
                  setTouring(false);
                  onSelectLevel(lvl);
                }}
                className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-transform hover:scale-105"
                style={{
                  borderColor: isSel ? b.accentColor : "rgba(255,255,255,0.15)",
                  backgroundColor: isSel ? b.accentColor : "rgba(255,255,255,0.05)",
                  color: isSel ? "#0B0E14" : "#DCE7F8",
                }}
              >
                {lvl}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-[#9AA7BD]">
          {focusBuilding.nameEn} · {courseCounts[selectedLevel]} courses ·{" "}
          <span className="text-[#DCE7F8]">{CEFR_META[selectedLevel].focus}</span>
        </p>
      </div>
    </div>
  );
}

function AnimatedPlazaRings({
  reducedMotion,
  accentColor,
}: {
  reducedMotion: boolean;
  accentColor: string;
}) {
  const pulseRingRef = useRef<Mesh>(null);
  const pulseMatRef = useRef<MeshBasicMaterial>(null);

  useFrame((state) => {
    if (reducedMotion || !pulseRingRef.current || !pulseMatRef.current) return;
    const cycle = (state.clock.elapsedTime * 0.28) % 1;
    const scale = 0.65 + cycle * 1.15;
    pulseRingRef.current.scale.set(scale, scale, 1);
    pulseMatRef.current.opacity = (1 - cycle) * 0.42;
  });

  return (
    <group position={[0, 0.02, 1]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[10.5, 11.1, 64]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.42} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[15.2, 15.6, 64]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.34} />
      </mesh>
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[9.4, 9.85, 64]} />
        <meshBasicMaterial ref={pulseMatRef} color={accentColor} transparent opacity={0.35} />
      </mesh>
    </group>
  );
}

function CefrPathways({
  selectedLevel,
  reducedMotion,
}: {
  selectedLevel: CefrLevel;
  reducedMotion: boolean;
}) {
  const buildings = AcademyManager.buildings;
  const selectedIdx = LEVELS.indexOf(selectedLevel);

  return (
    <group>
      {buildings.slice(0, -1).map((from, i) => {
        const to = buildings[i + 1]!;
        return (
          <PathwayArc
            key={`${from.level}-${to.level}`}
            from={from.position}
            to={to.position}
            color={i < selectedIdx ? "#D7B56D" : from.accentColor}
            highlighted={i === selectedIdx || i === selectedIdx - 1}
            phaseOffset={i * 0.22}
            reducedMotion={reducedMotion}
          />
        );
      })}
    </group>
  );
}

function PathwayArc({
  from,
  to,
  color,
  highlighted,
  phaseOffset,
  reducedMotion,
}: {
  from: [number, number, number];
  to: [number, number, number];
  color: string;
  highlighted: boolean;
  phaseOffset: number;
  reducedMotion: boolean;
}) {
  const orbRef = useRef<Mesh>(null);
  const orb2Ref = useRef<Mesh>(null);

  const dots = useMemo(() => {
    const start = new Vector3(from[0], 0.35, from[2]);
    const end = new Vector3(to[0], 0.35, to[2]);
    const arr: [number, number, number][] = [];
    for (let s = 1; s <= 11; s++) {
      const t = s / 12;
      const p = new Vector3().lerpVectors(start, end, t);
      p.y += Math.sin(t * Math.PI) * 1.15;
      arr.push([p.x, p.y, p.z]);
    }
    return arr;
  }, [from, to]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t1 = (state.clock.elapsedTime * (highlighted ? 0.55 : 0.32) + phaseOffset) % 1;
    const t2 = (t1 + 0.5) % 1;
    const place = (mesh: Mesh | null, t: number) => {
      if (!mesh) return;
      mesh.position.set(
        MathUtils.lerp(from[0], to[0], t),
        0.35 + Math.sin(t * Math.PI) * 1.15,
        MathUtils.lerp(from[2], to[2], t),
      );
    };
    place(orbRef.current, t1);
    place(orb2Ref.current, t2);
  });

  return (
    <group>
      {dots.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[highlighted ? 0.1 : 0.065, 8, 8]} />
          <meshBasicMaterial color={color} transparent opacity={highlighted ? 0.85 : 0.38} />
        </mesh>
      ))}
      <mesh ref={orbRef} position={[from[0], 0.5, from[2]]}>
        <sphereGeometry args={[highlighted ? 0.24 : 0.15, 12, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={highlighted ? 1.8 : 0.9}
        />
      </mesh>
      <mesh ref={orb2Ref} position={[to[0], 0.5, to[2]]}>
        <sphereGeometry args={[highlighted ? 0.18 : 0.12, 10, 10]} />
        <meshStandardMaterial
          color="#F4F7FB"
          emissive={color}
          emissiveIntensity={highlighted ? 1.4 : 0.7}
        />
      </mesh>
    </group>
  );
}

function CampusCenterObelisk({
  reducedMotion,
  selectedLevel,
}: {
  reducedMotion: boolean;
  selectedLevel: CefrLevel;
}) {
  const ringRef = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);
  const crystalRef = useRef<Mesh>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.55;
      ringRef.current.rotation.x += dt * 0.32;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y -= dt * 0.65;
      ring2Ref.current.rotation.x -= dt * 0.22;
    }
    if (crystalRef.current) {
      crystalRef.current.rotation.y += dt * 0.75;
      crystalRef.current.position.y = 2.35 + Math.sin(state.clock.elapsedTime * 1.8) * 0.22;
    }
  });

  return (
    <group position={[0, 0, 1]}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[2.6, 3.1, 0.5, 24]} />
        <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh ref={crystalRef} position={[0, 2.35, 0]}>
        <octahedronGeometry args={[1.0, 0]} />
        <meshStandardMaterial
          color="#D7B56D"
          emissive="#D7B56D"
          emissiveIntensity={0.62}
          metalness={0.85}
          roughness={0.16}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 2.35, 0]}>
        <torusGeometry args={[1.75, 0.055, 16, 48]} />
        <meshBasicMaterial color="#38BDF8" />
      </mesh>
      <mesh ref={ring2Ref} position={[0, 2.35, 0]}>
        <torusGeometry args={[2.25, 0.035, 14, 48]} />
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.8} />
      </mesh>
      <Html position={[0, 4.15, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-full border border-amber-400/50 bg-[#0B0E14]/90 px-3 py-1 text-[10px] font-semibold tracking-[0.18em] whitespace-nowrap text-[#D7B56D] uppercase shadow-lg backdrop-blur-md">
          DeutschAI Campus · A1 → C2 ({selectedLevel})
        </div>
      </Html>
    </group>
  );
}

function CampusPavilion({
  spec,
  courseCount,
  selected,
  reducedMotion,
  onSelect,
  onEnterRoom,
}: {
  spec: CampusBuildingSpec;
  courseCount: number;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
  onEnterRoom?: (room: LearningRoomKind, level: CefrLevel) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<Group>(null);
  const beaconRef = useRef<Group>(null);
  const orbitRingRef = useRef<Mesh>(null);
  const haloRef = useRef<Mesh>(null);
  const sparksRef = useRef<Group>(null);
  const floorMatRefs = useRef<(MeshStandardMaterial | null)[]>([]);

  const floors = Math.max(2, Math.round(spec.height / 1.8));
  const meta = CEFR_META[spec.level];

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const activeGlow = selected || hovered;

    if (groupRef.current) {
      const targetScale = selected ? 1.06 : hovered ? 1.03 : 1;
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-8 * dt);
      const nextS = MathUtils.lerp(groupRef.current.scale.x, targetScale, alpha);
      groupRef.current.scale.set(nextS, nextS, nextS);
    }

    if (!reducedMotion && beaconRef.current) {
      beaconRef.current.position.y =
        spec.height + 1.4 + Math.sin(t * 2.4 + spec.position[0]) * 0.28;
      beaconRef.current.rotation.y = t * (selected ? 1.45 : 0.75);
    }

    if (!reducedMotion && orbitRingRef.current) {
      orbitRingRef.current.rotation.z = t * (selected ? 1.15 : 0.45);
      orbitRingRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 1.2) * 0.25;
    }

    if (!reducedMotion && haloRef.current) {
      const pulse = selected ? 1 + Math.sin(t * 3.1) * 0.075 : 1;
      haloRef.current.scale.set(pulse, pulse, 1);
    }

    if (!reducedMotion && sparksRef.current && selected) {
      sparksRef.current.rotation.y += dt * 0.7;
      sparksRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.45 + idx * 0.16) % 1;
        child.position.y = 0.8 + cycle * (spec.height + 1.2);
      });
    }

    // Animated floor-by-floor illumination wave on selected/hovered building
    floorMatRefs.current.forEach((mat, idx) => {
      if (!mat) return;
      if (reducedMotion) {
        mat.emissiveIntensity = selected ? 1.0 : 0.4;
        return;
      }
      if (activeGlow) {
        const wave = 0.5 + 0.5 * Math.sin(t * 3.2 - idx * 0.75);
        mat.emissiveIntensity = (selected ? 0.75 : 0.5) + wave * (selected ? 0.85 : 0.45);
      } else {
        mat.emissiveIntensity = 0.34 + 0.08 * Math.sin(t * 1.4 + idx);
      }
    });
  });

  return (
    <group
      ref={groupRef}
      position={spec.position}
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
      {/* Stepped Graphite Plinth */}
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[spec.width + 1.15, 0.4, spec.depth + 1.15]} />
        <meshStandardMaterial
          color={selected ? "#1E293B" : "#151923"}
          metalness={0.55}
          roughness={0.32}
        />
      </mesh>

      {/* Main Architectural Core */}
      <mesh position={[0, spec.height / 2 + 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.width, spec.height, spec.depth]} />
        <meshStandardMaterial color="#181F2E" metalness={0.62} roughness={0.28} />
      </mesh>

      {/* Animated Glowing Floor Glass Strips */}
      {Array.from({ length: floors }, (_, i) => {
        const y = 1.2 + i * 1.55;
        if (y >= spec.height) return null;
        return (
          <mesh key={i} position={[0, y, 0]}>
            <boxGeometry args={[spec.width + 0.09, 0.38, spec.depth + 0.09]} />
            <meshStandardMaterial
              ref={(el) => {
                floorMatRefs.current[i] = el;
              }}
              color={spec.glassColor}
              emissive={spec.accentColor}
              emissiveIntensity={selected ? 1.0 : 0.38}
              metalness={0.3}
              roughness={0.14}
            />
          </mesh>
        );
      })}

      {/* Roof Crown */}
      <mesh position={[0, spec.height + 0.55, 0]}>
        <boxGeometry args={[spec.width * 0.72, 0.35, spec.depth * 0.72]} />
        <meshStandardMaterial
          color={spec.accentColor}
          emissive={spec.accentColor}
          emissiveIntensity={selected ? 0.85 : 0.28}
          metalness={0.75}
          roughness={0.2}
        />
      </mesh>

      {/* Pulsing Selection Ground Halo */}
      <mesh ref={haloRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[spec.width * 0.68, spec.width * 0.8, 36]} />
        <meshBasicMaterial
          color={spec.accentColor}
          transparent
          opacity={selected ? 0.95 : hovered ? 0.65 : 0.28}
        />
      </mesh>

      {/* Floating Crystal Beacon + Tilted Orbital Ring */}
      <group ref={beaconRef} position={[0, spec.height + 1.4, 0]}>
        <mesh>
          <octahedronGeometry args={[selected ? 0.58 : 0.38, 0]} />
          <meshStandardMaterial
            color={spec.accentColor}
            emissive={spec.accentColor}
            emissiveIntensity={selected ? 1.4 : 0.65}
          />
        </mesh>
        <mesh ref={orbitRingRef}>
          <torusGeometry args={[selected ? 1.15 : 0.78, 0.04, 12, 36]} />
          <meshBasicMaterial
            color={selected ? "#F4F7FB" : spec.accentColor}
            transparent
            opacity={selected ? 0.9 : 0.45}
          />
        </mesh>
      </group>

      {/* Rising Study Sparks around Active Pavilion */}
      {selected && (
        <group ref={sparksRef}>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const angle = (idx / 6) * Math.PI * 2;
            const r = spec.width * 0.66;
            return (
              <mesh key={idx} position={[Math.cos(angle) * r, 1 + idx, Math.sin(angle) * r]}>
                <sphereGeometry args={[0.11, 8, 8]} />
                <meshBasicMaterial color={idx % 2 === 0 ? spec.accentColor : "#D7B56D"} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* In-World 3D Spatial Holographic Building Marker + Rich Clarity Card */}
      <Html position={[0, spec.height + 2.85, 0]} center zIndexRange={[10, 0]}>
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap shadow-xl backdrop-blur-md transition-transform hover:scale-105"
            style={{
              backgroundColor: selected ? spec.accentColor : "rgba(11,14,20,0.88)",
              borderColor: spec.accentColor,
              color: selected ? "#0B0E14" : "#F4F7FB",
            }}
          >
            {spec.level} · {spec.nameEn}
          </button>

          {selected && (
            <div className="w-64 rounded-2xl border border-sky-400/50 bg-[#0B0E14]/94 p-3 text-left text-[#F4F7FB] shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#D7B56D]">{spec.nameDe}</span>
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[9px] font-bold text-sky-300">
                  {courseCount} Courses
                </span>
              </div>
              <p className="mt-1 text-[10px] font-medium text-[#38BDF8]">
                {meta.exam} · {meta.hours}
              </p>
              <p className="mt-1 text-[10px] leading-snug text-[#DCE7F8]">{spec.objective}</p>
              <p className="mt-1 text-[9px] text-[#9AA7BD]">Focus: {meta.focus}</p>
              {onEnterRoom && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {(["grammar", "vocabulary", "speaking", "exam"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEnterRoom(r, spec.level);
                      }}
                      className="cursor-pointer rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-100 hover:bg-sky-500/40"
                    >
                      {AcademyManager.rooms[r].label.split(" ")[0]} →
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Html>
    </group>
  );
}

function CampusParticles({ count, reducedMotion }: { count: number; reducedMotion: boolean }) {
  const ref = useRef<Group>(null);
  const points = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 * 3;
      const r = 8 + ((i * 7) % 24);
      const y = 2 + ((i * 13) % 14);
      arr.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    return arr;
  }, [count]);

  useFrame((state, delta) => {
    if (!reducedMotion && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * 0.04;
      ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.35;
    }
  });

  return (
    <group ref={ref}>
      {points.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.075, 6, 6]} />
          <meshBasicMaterial color={idx % 2 === 0 ? "#38BDF8" : "#D7B56D"} />
        </mesh>
      ))}
    </group>
  );
}
