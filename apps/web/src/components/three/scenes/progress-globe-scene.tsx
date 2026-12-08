"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import {
  EnvironmentManager,
  type GlobeSatelliteNode,
  type ProgressUniverseSnapshot,
} from "@/lib/universe";

export interface ProgressGlobeSceneProps {
  snapshot: ProgressUniverseSnapshot;
  selectedSatelliteKey: string | null;
  onSelectSatellite: (sat: GlobeSatelliteNode) => void;
}

/**
 * 3D Learning Progress Globe, Orbiting Skill Satellites, Grammar Mastery Tree & Streak Pillar:
 * Every 3D node carries an in-world orbiting spatial badge anchored directly to the mesh.
 */
export default function ProgressGlobeScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  snapshot,
  selectedSatelliteKey,
  onSelectSatellite,
}: SceneProps & ProgressGlobeSceneProps) {
  const sky = EnvironmentManager.skyForRealm("progress-globe");

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.15}
        camera={{ fov: 45, near: 0.1, far: 120, position: [0, 3.8, 10.6] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 16, 48]} />
        <ambientLight intensity={0.5} color="#CBD5E1" />
        <directionalLight position={[10, 12, 10]} intensity={1.6} color="#D7B56D" />
        <pointLight position={[-8, 5, 6]} intensity={1.8} color="#3B82F6" distance={30} />
        <pointLight position={[6, -3, -6]} intensity={1.4} color="#8B5CF6" distance={26} />

        <CentralGlobe snapshot={snapshot} reducedMotion={reducedMotion} />

        <SatelliteOrbitGroup
          satellites={snapshot.satellites}
          selectedKey={selectedSatelliteKey}
          reducedMotion={reducedMotion}
          onSelect={onSelectSatellite}
        />

        <GrammarMasteryTree
          branches={snapshot.grammarTreeBranches}
          reducedMotion={reducedMotion}
        />

        <StreakEnergyPillar streakDays={snapshot.streakDays} reducedMotion={reducedMotion} />

        <CameraController
          target={[0, 0.3, 0]}
          distance={10.8}
          polar={1.26}
          autoOrbitSpeed={reducedMotion ? 0 : 0.06}
          reducedMotion={reducedMotion}
          minDistance={6.2}
          maxDistance={18}
        />
      </SceneCanvas>
    </div>
  );
}

function CentralGlobe({
  snapshot,
  reducedMotion,
}: {
  snapshot: ProgressUniverseSnapshot;
  reducedMotion: boolean;
}) {
  const globeRef = useRef<Mesh>(null);
  const ringRef = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (reducedMotion) return;
    if (globeRef.current) globeRef.current.rotation.y += delta * 0.25;
    if (ringRef.current) ringRef.current.rotation.z += delta * 0.35;
  });

  const glowIntensity = 0.25 + (snapshot.overallPercent / 100) * 0.85;

  return (
    <group position={[0, 0.4, 0]}>
      <mesh ref={globeRef}>
        <icosahedronGeometry args={[1.65, 2]} />
        <meshStandardMaterial
          color="#151923"
          emissive="#3B82F6"
          emissiveIntensity={glowIntensity}
          wireframe
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.42, 32, 32]} />
        <meshStandardMaterial
          color="#0F172A"
          metalness={0.75}
          roughness={0.22}
          emissive="#1D4ED8"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2.6, 0.2, 0]}>
        <torusGeometry args={[2.35, 0.045, 16, 72]} />
        <meshStandardMaterial
          color="#D7B56D"
          emissive="#D7B56D"
          emissiveIntensity={0.65}
          metalness={0.85}
          roughness={0.2}
        />
      </mesh>
      <Html position={[0, 2.35, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-full border border-amber-400/50 bg-[#0B0E14]/90 px-3 py-1 text-[11px] font-bold whitespace-nowrap text-[#D7B56D] shadow-xl backdrop-blur-md">
          {snapshot.cefrLevel} → {snapshot.targetLevel} · {snapshot.overallPercent}%
        </div>
      </Html>
    </group>
  );
}

function SatelliteOrbitGroup({
  satellites,
  selectedKey,
  reducedMotion,
  onSelect,
}: {
  satellites: GlobeSatelliteNode[];
  selectedKey: string | null;
  reducedMotion: boolean;
  onSelect: (sat: GlobeSatelliteNode) => void;
}) {
  const groupRef = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.11;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.4, 0]}>
      {satellites.map((sat) => {
        const x = Math.cos(sat.orbitAngle) * sat.orbitRadius;
        const z = Math.sin(sat.orbitAngle) * sat.orbitRadius;
        const selected = sat.key === selectedKey;
        const radius = 0.28 + (sat.percent / 100) * 0.22;
        return (
          <group
            key={sat.key}
            position={[x, sat.elevation, z]}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(sat);
            }}
            onPointerOver={() => {
              if (typeof document !== "undefined") document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              if (typeof document !== "undefined") document.body.style.cursor = "auto";
            }}
          >
            <mesh>
              <octahedronGeometry args={[selected ? radius * 1.28 : radius, 1]} />
              <meshStandardMaterial
                color={sat.color}
                emissive={sat.color}
                emissiveIntensity={selected ? 1.2 : 0.55}
                metalness={0.6}
                roughness={0.2}
              />
            </mesh>
            <Html position={[0, radius + 0.45, 0]} center zIndexRange={[10, 0]}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(sat);
                }}
                className="cursor-pointer rounded-full border px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: selected ? sat.color : "rgba(11,14,20,0.88)",
                  borderColor: sat.color,
                  color: selected ? "#0B0E14" : "#F4F7FB",
                }}
              >
                {sat.label} · {sat.percent}%
              </button>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

function GrammarMasteryTree({
  branches,
  reducedMotion,
}: {
  branches: ProgressUniverseSnapshot["grammarTreeBranches"];
  reducedMotion: boolean;
}) {
  const treeRef = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!reducedMotion && treeRef.current) {
      treeRef.current.rotation.y += delta * 0.16;
    }
  });
  return (
    <group ref={treeRef} position={[-5.4, -1.3, -1.2]}>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.12, 0.24, 2.6, 12]} />
        <meshStandardMaterial color="#8B5CF6" emissive="#8B5CF6" emissiveIntensity={0.35} />
      </mesh>
      {branches.map((b, i) => {
        const y = 1.1 + i * 0.34;
        const len = 0.55 + (b.mastery / 100) * 0.7;
        return (
          <group key={b.label} position={[0, y, 0]} rotation={[0, b.angle, 0.45]}>
            <mesh position={[len / 2, 0, 0]}>
              <boxGeometry args={[len, 0.08, 0.08]} />
              <meshStandardMaterial color="#D7B56D" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[len, 0.05, 0]}>
              <sphereGeometry args={[0.16, 12, 12]} />
              <meshStandardMaterial
                color="#38BDF8"
                emissive="#38BDF8"
                emissiveIntensity={0.35 + (b.mastery / 100) * 0.8}
              />
            </mesh>
          </group>
        );
      })}
      <Html position={[0, 3.6, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-full border border-violet-400/50 bg-[#0B0E14]/90 px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-violet-200 backdrop-blur-md">
          Grammar Tree
        </div>
      </Html>
    </group>
  );
}

function StreakEnergyPillar({
  streakDays,
  reducedMotion,
}: {
  streakDays: number;
  reducedMotion: boolean;
}) {
  const crystalRef = useRef<Mesh>(null);
  const height = Math.min(3.6, 0.9 + streakDays * 0.22);
  useFrame((state) => {
    if (!reducedMotion && crystalRef.current) {
      crystalRef.current.position.y = height + 0.65 + Math.sin(state.clock.elapsedTime * 2.4) * 0.16;
      crystalRef.current.rotation.y = state.clock.elapsedTime * 1.1;
    }
  });
  return (
    <group position={[5.4, -1.3, -1.2]}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.42, 0.56, height, 16]} />
        <meshStandardMaterial
          color="#1E2433"
          emissive="#D7B56D"
          emissiveIntensity={streakDays > 0 ? 0.55 : 0.12}
          metalness={0.65}
          roughness={0.25}
        />
      </mesh>
      <mesh ref={crystalRef} position={[0, height + 0.65, 0]}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial
          color="#D7B56D"
          emissive="#D7B56D"
          emissiveIntensity={streakDays > 0 ? 1.25 : 0.3}
        />
      </mesh>
      <Html position={[0, height + 1.5, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-full border border-amber-400/50 bg-[#0B0E14]/90 px-2.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-[#D7B56D] backdrop-blur-md">
          {streakDays}d Streak
        </div>
      </Html>
    </group>
  );
}
