"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import type { CefrLevel } from "@/lib/api/queries";
import { AcademyManager, EnvironmentManager, type CampusBuildingSpec, type LearningRoomKind } from "@/lib/universe";

export interface AcademyCampusSceneProps {
  selectedLevel: CefrLevel;
  onSelectLevel: (level: CefrLevel) => void;
  onEnterRoom?: (room: LearningRoomKind, level: CefrLevel) => void;
}

/**
 * 3D Academy Campus with In-World 3D Spatial UI:
 * Every A1–C2 architectural building carries a live floating 3D holographic nameplate
 * anchored directly above its roof in 3D space, and the selected pavilion opens an
 * interactive 3D spatial room-portal hologram right beside the building.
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

  const cameraTarget: [number, number, number] = [
    focusBuilding.position[0] * 0.52,
    focusBuilding.height * 0.42 + 0.9,
    focusBuilding.position[2] * 0.52,
  ];

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.15}
        camera={{ fov: 46, near: 0.1, far: 180, position: [0, 14, 24] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 28, 92]} />
        <ambientLight intensity={0.48} color="#CBD5E1" />
        <directionalLight
          position={[18, 28, 16]}
          intensity={1.7}
          color={sky.key}
          castShadow={quality === "high"}
        />
        <pointLight position={[-14, 12, -10]} intensity={1.5} color={sky.rim} distance={48} />
        <pointLight position={[10, 10, 12]} intensity={1.2} color="#8B5CF6" distance={42} />

        {/* Illuminated Midnight Plaza */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
          <circleGeometry args={[34, 64]} />
          <meshStandardMaterial color="#0F141F" roughness={0.62} metalness={0.28} />
        </mesh>

        {/* Central Orbital Academy Walkway Rings */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 1]}>
          <ringGeometry args={[10.5, 11.1, 64]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.45} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 1]}>
          <ringGeometry args={[15.2, 15.6, 64]} />
          <meshBasicMaterial color="#8B5CF6" transparent opacity={0.35} />
        </mesh>

        {/* Central Holographic Academy Monument */}
        <CampusCenterObelisk reducedMotion={reducedMotion} />

        {/* 6 Distinct CEFR Buildings (A1–C2) with In-World 3D Holographic Signs */}
        {AcademyManager.buildings.map((b) => (
          <CampusPavilion
            key={b.level}
            spec={b}
            selected={b.level === selectedLevel}
            reducedMotion={reducedMotion}
            onSelect={() => onSelectLevel(b.level)}
            onEnterRoom={onEnterRoom}
          />
        ))}

        <CampusParticles count={quality === "low" ? 40 : 90} reducedMotion={reducedMotion} />

        <CameraController
          target={cameraTarget}
          distance={19}
          polar={1.08}
          autoOrbitSpeed={reducedMotion ? 0 : 0.05}
          reducedMotion={reducedMotion}
          minDistance={10}
          maxDistance={34}
        />
      </SceneCanvas>
    </div>
  );
}

function CampusCenterObelisk({ reducedMotion }: { reducedMotion: boolean }) {
  const ringRef = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!reducedMotion && ringRef.current) {
      ringRef.current.rotation.z += delta * 0.45;
      ringRef.current.rotation.x += delta * 0.25;
    }
  });
  return (
    <group position={[0, 0, 1]}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[2.6, 3.1, 0.5, 24]} />
        <meshStandardMaterial color="#151923" metalness={0.6} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2.2, 0]}>
        <octahedronGeometry args={[0.95, 0]} />
        <meshStandardMaterial
          color="#D7B56D"
          emissive="#D7B56D"
          emissiveIntensity={0.45}
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>
      <mesh ref={ringRef} position={[0, 2.2, 0]}>
        <torusGeometry args={[1.7, 0.05, 16, 48]} />
        <meshBasicMaterial color="#38BDF8" />
      </mesh>
      <Html position={[0, 3.85, 0]} center zIndexRange={[10, 0]}>
        <div className="pointer-events-none rounded-full border border-amber-400/50 bg-[#0B0E14]/88 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] whitespace-nowrap text-[#D7B56D] uppercase shadow-lg backdrop-blur-md">
          DeutschAI Campus · A1–C2
        </div>
      </Html>
    </group>
  );
}

function CampusPavilion({
  spec,
  selected,
  reducedMotion,
  onSelect,
  onEnterRoom,
}: {
  spec: CampusBuildingSpec;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
  onEnterRoom?: (room: LearningRoomKind, level: CefrLevel) => void;
}) {
  const beaconRef = useRef<Group>(null);
  useFrame((state) => {
    if (!reducedMotion && beaconRef.current) {
      beaconRef.current.position.y =
        spec.height + 1.3 + Math.sin(state.clock.elapsedTime * 2.2 + spec.position[0]) * 0.22;
      beaconRef.current.rotation.y = state.clock.elapsedTime * 0.8;
    }
  });

  const floors = Math.max(2, Math.round(spec.height / 1.8));

  return (
    <group
      position={spec.position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={() => {
        if (typeof document !== "undefined") document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        if (typeof document !== "undefined") document.body.style.cursor = "auto";
      }}
    >
      {/* Stepped Graphite Plinth */}
      <mesh position={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[spec.width + 1.1, 0.4, spec.depth + 1.1]} />
        <meshStandardMaterial
          color={selected ? "#1E293B" : "#151923"}
          metalness={0.5}
          roughness={0.35}
        />
      </mesh>

      {/* Main Architectural Core */}
      <mesh position={[0, spec.height / 2 + 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.width, spec.height, spec.depth]} />
        <meshStandardMaterial color="#181F2E" metalness={0.62} roughness={0.28} />
      </mesh>

      {/* Glowing Floor Glass Strips */}
      {Array.from({ length: floors }, (_, i) => {
        const y = 1.2 + i * 1.55;
        if (y >= spec.height) return null;
        return (
          <mesh key={i} position={[0, y, 0]}>
            <boxGeometry args={[spec.width + 0.08, 0.36, spec.depth + 0.08]} />
            <meshStandardMaterial
              color={spec.glassColor}
              emissive={spec.accentColor}
              emissiveIntensity={selected ? 0.95 : 0.38}
              metalness={0.3}
              roughness={0.15}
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
          emissiveIntensity={selected ? 0.65 : 0.25}
          metalness={0.75}
          roughness={0.2}
        />
      </mesh>

      {/* Selection Ground Halo */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <ringGeometry args={[spec.width * 0.68, spec.width * 0.78, 32]} />
        <meshBasicMaterial
          color={spec.accentColor}
          transparent
          opacity={selected ? 0.92 : 0.28}
        />
      </mesh>

      {/* Floating Crystal Beacon */}
      <group ref={beaconRef} position={[0, spec.height + 1.3, 0]}>
        <mesh>
          <octahedronGeometry args={[selected ? 0.52 : 0.36, 0]} />
          <meshStandardMaterial
            color={spec.accentColor}
            emissive={spec.accentColor}
            emissiveIntensity={selected ? 1.2 : 0.6}
          />
        </mesh>
      </group>

      {/* In-World 3D Spatial Holographic Building Marker */}
      <Html position={[0, spec.height + 2.55, 0]} center zIndexRange={[10, 0]}>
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
            <div className="w-56 rounded-2xl border border-sky-400/45 bg-[#0B0E14]/92 p-2.5 text-left text-[#F4F7FB] shadow-2xl backdrop-blur-md">
              <p className="text-[11px] font-semibold text-[#D7B56D]">{spec.nameDe}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-[#9AA7BD]">{spec.objective}</p>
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
                      className="cursor-pointer rounded-full border border-sky-400/35 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/40"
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

  useFrame((_, delta) => {
    if (!reducedMotion && ref.current) {
      ref.current.rotation.y += delta * 0.03;
    }
  });

  return (
    <group ref={ref}>
      {points.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.07, 6, 6]} />
          <meshBasicMaterial color={idx % 2 === 0 ? "#38BDF8" : "#D7B56D"} />
        </mesh>
      ))}
    </group>
  );
}
