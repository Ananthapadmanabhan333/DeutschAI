"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import { DoubleSide, InstancedMesh, Object3D, type Group, type Mesh } from "three";

import {
  WORLD_BUILDINGS,
  WORLD_NPCS,
  type WeatherMode,
  type WorldBuilding,
} from "@/lib/open-world";
import type { CharacterMood } from "@/lib/simulators";

import {
  GoldenFireflies,
  ShimmeringWater,
  SoaringBirds,
  SunCorona,
  TwilightStars,
} from "../architecture/ambient-fx";
import { AlpineMistLayer, VolumetricSunbeams, type SunbeamSpec } from "../architecture/cinematic-fx";
import { Sky, TownLights } from "../architecture/kit";
import { archPalette, sceneMoods, type SceneMood } from "../architecture/palette";
import { between, seeded } from "../architecture/random";
import { TutorCharacter3D } from "../architecture/tutor-character";
import type { PlayerTransformState } from "./player-avatar";

/**
 * Interconnected 8-District 3D German City Environment:
 * Inspired by Berlin, Munich, Hamburg, Frankfurt, and Heidelberg. Features modular
 * architectural silhouettes per district, instanced boulevard trees & lanterns, an animated
 * Straßenbahn tram looping around City Centre, strolling ambient citizens, 10 living AI NPCs,
 * glowing entrance portals into all 6 playable 3D interiors, GPS mission pillar beacon, and
 * procedural Rain / Alpine Snow weather.
 */

const _dummy = new Object3D();
const SUN: [number, number, number] = [28, 22, 34];

const CITY_SUNBEAMS: SunbeamSpec[] = [
  {
    position: [-9, 10, -6],
    rotation: [0.16, 0, -0.38],
    radiusTop: 1.8,
    radiusBottom: 5.5,
    length: 22,
    opacity: 0.09,
  },
  {
    position: [0, 12, -46],
    rotation: [0.14, 0, -0.35],
    radiusTop: 2.2,
    radiusBottom: 6.4,
    length: 24,
    opacity: 0.08,
  },
];

export function CityWorld({
  mood,
  weather,
  detail,
  shadows,
  motion,
  activeNpcId,
  activeNpcMood,
  missionBeaconAt,
  playerRef,
  onSelectNpc,
  onEnterInterior,
}: {
  mood: SceneMood;
  weather: WeatherMode;
  detail: number;
  shadows: boolean;
  motion: boolean;
  activeNpcId: string | null;
  activeNpcMood: CharacterMood;
  missionBeaconAt: [number, number] | null;
  playerRef: RefObject<PlayerTransformState>;
  onSelectNpc: (npcId: string) => void;
  onEnterInterior: (interiorId: string) => void;
}) {
  const cfg = sceneMoods[mood];

  return (
    <>
      <fog attach="fog" args={[cfg.fog, 48, 155]} />
      <Sky radius={165} sun={SUN} colors={cfg.sky} />
      <SunCorona
        direction={SUN}
        distance={118}
        coreColor={cfg.sunCore}
        haloColor={cfg.sunColor}
        radius={mood === "night" ? 3.5 : 5.4}
        motion={motion}
      />
      <TownLights mood={mood} sun={SUN} shadows={shadows} />

      {/* Ground, German cobblestone boulevards, Marienplatz fountain square & canal */}
      <CityGroundAndRoads shadows={shadows} motion={motion} />

      {/* All 21 German architectural landmarks across the 8 interconnected districts */}
      {WORLD_BUILDINGS.map((b) => (
        <DistrictBuilding
          key={b.id}
          building={b}
          shadows={shadows}
          motion={motion}
          onEnterInterior={onEnterInterior}
        />
      ))}

      {/* Instanced European boulevard trees & glowing wrought-iron streetlamps */}
      <BoulevardTrees count={detail < 0.5 ? 36 : 64} shadows={shadows} />
      <BoulevardStreetlamps />

      {/* Animated German Straßenbahn tram gliding around the central ring boulevard */}
      <CityTram motion={motion} shadows={shadows} />

      {/* Animated strolling ambient city citizens */}
      <AmbientPedestrians count={detail < 0.5 ? 8 : 16} motion={motion} />

      {/* 10 Living AI NPCs across all 8 districts */}
      {WORLD_NPCS.map((npc) => {
        const isTalking = activeNpcId === npc.id;
        return (
          <group
            key={npc.id}
            onClick={(e) => {
              e.stopPropagation();
              onSelectNpc(npc.id);
            }}
          >
            <TutorCharacter3D
              position={[npc.position[0], 0, npc.position[1]]}
              rotationY={npc.rotationY}
              coatColor={npc.coatColor}
              accentColor={npc.accentColor}
              mood={isTalking ? activeNpcMood : "idle"}
              motion={motion}
            />
          </group>
        );
      })}

      {/* Tall champagne-gold GPS beacon column for the active German mission */}
      {missionBeaconAt && <MissionBeaconPillar position={missionBeaconAt} motion={motion} />}

      {/* Atmospheric polish: alpine valley mist, sunbeams, stars, birds, fireflies */}
      {detail >= 0.5 && (
        <>
          <AlpineMistLayer
            position={[0, 0.9, 0]}
            size={[150, 150]}
            color={mood === "night" ? "#1E4237" : "#F0E1C6"}
            opacity={mood === "night" ? 0.14 : 0.18}
            motion={motion}
          />
          <VolumetricSunbeams
            beams={CITY_SUNBEAMS}
            color={mood === "night" ? "#B8D6F0" : "#FFE0A8"}
            motion={motion}
          />
        </>
      )}
      <TwilightStars
        count={detail < 0.5 ? 28 : 54}
        radius={130}
        opacity={cfg.starOpacity}
        motion={motion}
      />
      <SoaringBirds count={detail < 0.5 ? 3 : 7} center={[0, 18, -14]} radius={24} motion={motion} />
      <GoldenFireflies
        count={Math.round((detail < 0.5 ? 16 : 32) * cfg.fireflyBoost)}
        center={[0, 3.2, 0]}
        spread={[80, 5, 80]}
        size={0.12}
        seed={808}
        motion={motion}
      />

      {/* Dynamic Weather System (Clear / Gentle Rain / Alpine Snow) */}
      {weather !== "clear" && (
        <WeatherParticles
          mode={weather}
          count={detail < 0.5 ? 120 : 260}
          playerRef={playerRef}
          motion={motion}
        />
      )}
    </>
  );
}

/** Ground meadow, boulevard road grid, Marienplatz fountain square, sports field & park canal. */
function CityGroundAndRoads({ shadows, motion }: { shadows: boolean; motion: boolean }) {
  return (
    <group>
      {/* Main city meadow ground */}
      <mesh position={[0, -0.05, 0]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[190, 190]} />
        <meshStandardMaterial color="#7B9B7E" roughness={0.96} />
      </mesh>

      {/* Cobblestone urban pavement core */}
      <mesh position={[0, -0.01, 0]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[136, 136]} />
        <meshStandardMaterial color="#CFC6B7" roughness={0.92} />
      </mesh>

      {/* Main N-S & E-W boulevards + district ring avenues */}
      {[0, -21.5, 21.5].map((offset) => (
        <group key={offset}>
          {/* North-South avenue */}
          <mesh position={[offset, 0.015, 0]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
            <planeGeometry args={[offset === 0 ? 7.6 : 5.4, 134]} />
            <meshStandardMaterial color="#4B5551" roughness={0.9} />
          </mesh>
          {/* East-West avenue */}
          <mesh position={[0, 0.018, offset]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
            <planeGeometry args={[134, offset === 0 ? 7.6 : 5.4]} />
            <meshStandardMaterial color="#4B5551" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Central Marienplatz-inspired circular cobblestone plaza */}
      <mesh position={[0, 0.03, 0]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <circleGeometry args={[11.5, 36]} />
        <meshStandardMaterial color="#DED4C3" roughness={0.86} />
      </mesh>
      {/* Central European stone fountain & champagne water basin */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.35, 0]} castShadow={shadows}>
          <cylinderGeometry args={[2.3, 2.5, 0.7, 16]} />
          <meshStandardMaterial color="#B8B0A2" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.56, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[2.05, 16]} />
          <meshStandardMaterial color="#276354" roughness={0.22} metalness={0.25} />
        </mesh>
        <mesh position={[0, 1.35, 0]} castShadow={shadows}>
          <cylinderGeometry args={[0.35, 0.55, 1.6, 10]} />
          <meshStandardMaterial color="#C8C0B2" roughness={0.75} />
        </mesh>
        <mesh position={[0, 2.25, 0]}>
          <octahedronGeometry args={[0.42, 0]} />
          <meshStandardMaterial color="#D7B56D" roughness={0.3} metalness={0.55} />
        </mesh>
      </group>

      {/* Recreation District green park & football pitch */}
      <mesh position={[-37, 0.025, 42]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#3E7358" roughness={0.92} />
      </mesh>
      {/* Turquoise swimming pool beside sports centre */}
      <mesh position={[-33, 0.04, 52]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[10, 6]} />
        <meshStandardMaterial color="#3A8C82" roughness={0.2} metalness={0.2} />
      </mesh>

      {/* NE Riverfront Canal & Park Promenade */}
      <mesh position={[42, 0.024, -42]} rotation-x={-Math.PI / 2} receiveShadow={shadows}>
        <planeGeometry args={[32, 32]} />
        <meshStandardMaterial color="#4D7E5D" roughness={0.95} />
      </mesh>
      <ShimmeringWater
        size={[26, 9]}
        position={[42, 0.05, -42]}
        color="#1C493C"
        shimmerCount={18}
        motion={motion}
      />

      {/* Railway tracks behind Hauptbahnhof */}
      <mesh position={[0, 0.03, 55.5]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[48, 3.6]} />
        <meshStandardMaterial color="#5E5B55" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Modular architectural German landmark building with glowing interactive entrance portal. */
function DistrictBuilding({
  building,
  shadows,
  motion,
  onEnterInterior,
}: {
  building: WorldBuilding;
  shadows: boolean;
  motion: boolean;
  onEnterInterior: (interiorId: string) => void;
}) {
  const [w, h, d] = building.size;
  const [x, z] = building.position;
  const portalRef = useRef<Mesh>(null);

  useFrame((state) => {
    if (!portalRef.current || !motion) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 3.1) * 0.1;
    portalRef.current.scale.set(s, s, 1);
  });

  const isTower = building.style === "tower";
  const isHospital = building.style === "hospital";
  const isUniversity = building.style === "university";
  const isStation = building.style === "station";
  const isCafe = building.style === "cafe";

  return (
    <group>
      <group position={[x, 0, z]}>
        {/* Main architectural volume */}
        <mesh position={[0, h / 2, 0]} castShadow={shadows} receiveShadow={shadows}>
          <boxGeometry args={[w, h, d]} />
          <meshStandardMaterial
            color={building.wallColor}
            roughness={isTower ? 0.32 : 0.84}
            metalness={isTower ? 0.35 : 0.04}
          />
        </mesh>

        {/* Illuminated evening window bands */}
        {[0.34, 0.68].map((frac, idx) => (
          <mesh key={idx} position={[0, h * frac, d / 2 + 0.03]}>
            <boxGeometry args={[w * 0.78, h * 0.14, 0.04]} />
            <meshBasicMaterial color={isTower ? "#F3D38A" : "#FFE2A0"} toneMapped={false} />
          </mesh>
        ))}

        {/* Architectural roof / signature German silhouette */}
        {isUniversity || building.style === "museum" ? (
          <group position={[0, h, 0]}>
            <mesh position={[0, 0.35, 0]} castShadow={shadows}>
              <boxGeometry args={[w + 0.5, 0.7, d + 0.5]} />
              <meshStandardMaterial color="#D8CFC0" roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.5, 0]} castShadow={shadows}>
              <sphereGeometry args={[Math.min(w, d) * 0.38, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={building.roofColor} roughness={0.5} metalness={0.25} />
            </mesh>
          </group>
        ) : isStation ? (
          <mesh position={[0, h + 0.9, 0]} rotation-z={Math.PI / 2} castShadow={shadows}>
            <cylinderGeometry args={[d * 0.48, d * 0.48, w + 0.6, 16, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#384D47" roughness={0.42} metalness={0.35} />
          </mesh>
        ) : isTower ? (
          <group position={[0, h, 0]}>
            <mesh position={[0, 0.6, 0]}>
              <boxGeometry args={[w * 0.86, 1.2, d * 0.86]} />
              <meshStandardMaterial color={building.roofColor} roughness={0.45} metalness={0.4} />
            </mesh>
            <mesh position={[0, 2.2, 0]}>
              <cylinderGeometry args={[0.08, 0.14, 2.4, 8]} />
              <meshBasicMaterial color={archPalette.light} toneMapped={false} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, h + 1.35, 0]} rotation-y={Math.PI / 4} castShadow={shadows}>
            <coneGeometry args={[Math.max(w, d) * 0.68, 2.7, 4]} />
            <meshStandardMaterial color={building.roofColor} flatShading roughness={0.82} />
          </mesh>
        )}

        {/* Café terracotta striped awning */}
        {isCafe && (
          <mesh position={[0, 2.4, d / 2 + 0.75]} rotation-x={0.22} castShadow={shadows}>
            <boxGeometry args={[w * 0.85, 0.14, 1.5]} />
            <meshStandardMaterial color="#B85C38" roughness={0.75} />
          </mesh>
        )}

        {/* Hospital glowing terracotta medical cross & emerald Apotheke sign */}
        {isHospital && (
          <group position={[0, h - 1.5, -d / 2 - 0.12]}>
            <mesh>
              <boxGeometry args={[0.55, 2.1, 0.1]} />
              <meshBasicMaterial color="#B85C38" toneMapped={false} />
            </mesh>
            <mesh>
              <boxGeometry args={[2.1, 0.55, 0.1]} />
              <meshBasicMaterial color="#B85C38" toneMapped={false} />
            </mesh>
          </group>
        )}

        {/* Rathaus clock spire */}
        {building.style === "rathaus" && (
          <group position={[0, h + 2.8, 0]}>
            <mesh castShadow={shadows}>
              <boxGeometry args={[2.1, 3.6, 2.1]} />
              <meshStandardMaterial color="#D8CFC0" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.6, 1.08]}>
              <circleGeometry args={[0.62, 16]} />
              <meshBasicMaterial color="#FFE3A1" toneMapped={false} />
            </mesh>
            <mesh position={[0, 2.9, 0]}>
              <coneGeometry args={[1.5, 2.4, 4]} />
              <meshStandardMaterial color="#5F8F7C" roughness={0.65} />
            </mesh>
          </group>
        )}
      </group>

      {/* Glowing enterable interior portal ring at building door */}
      {building.doorAt && building.interiorId && (
        <group
          position={[building.doorAt[0], 0.06, building.doorAt[1]]}
          onClick={(e) => {
            e.stopPropagation();
            if (building.interiorId) onEnterInterior(building.interiorId);
          }}
        >
          <mesh ref={portalRef} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.95, 1.28, 32]} />
            <meshBasicMaterial color={archPalette.light} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.9, 0]}>
            <cylinderGeometry args={[0.95, 1.05, 1.8, 24, 1, true]} />
            <meshBasicMaterial
              color={archPalette.light}
              transparent
              opacity={0.14}
              side={DoubleSide}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Instanced European boulevard trees placed cleanly along avenues and parks. */
function BoulevardTrees({ count, shadows }: { count: number; shadows: boolean }) {
  const trunkRef = useRef<InstancedMesh>(null);
  const crownRef = useRef<InstancedMesh>(null);

  const trees = useMemo(() => {
    const rand = seeded(404);
    const list: { x: number; z: number; scale: number }[] = [];
    const ringCoords = [-26, -16, 16, 26, -58, 58];
    for (let i = 0; i < count; i++) {
      const a = ringCoords[i % ringCoords.length]!;
      const b = between(rand, -58, 58);
      const swap = i % 2 === 0;
      const x = swap ? a + between(rand, -1.2, 1.2) : b;
      const z = swap ? b : a + between(rand, -1.2, 1.2);
      // Skip spots too close to central road axes or building cores
      if (Math.abs(x) < 6 || Math.abs(z) < 6) continue;
      const hitsBuilding = WORLD_BUILDINGS.some(
        (bld) =>
          Math.abs(x - bld.position[0]) < bld.size[0] / 2 + 2.5 &&
          Math.abs(z - bld.position[1]) < bld.size[2] / 2 + 2.5,
      );
      if (hitsBuilding) continue;
      list.push({ x, z, scale: between(rand, 0.85, 1.35) });
    }
    return list;
  }, [count]);

  useFrame(() => {
    const trunks = trunkRef.current;
    const crowns = crownRef.current;
    if (!trunks || !crowns) return;
    if (trunks.userData.built) return;
    trees.forEach((t, i) => {
      _dummy.position.set(t.x, 1.0 * t.scale, t.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(t.scale, t.scale, t.scale);
      _dummy.updateMatrix();
      trunks.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.75 * t.scale, t.z);
      _dummy.scale.set(t.scale * 1.15, t.scale * 1.3, t.scale * 1.15);
      _dummy.updateMatrix();
      crowns.setMatrixAt(i, _dummy.matrix);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    trunks.userData.built = true;
  });

  if (trees.length === 0) return null;
  return (
    <group>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        castShadow={shadows}
      >
        <cylinderGeometry args={[0.16, 0.22, 2.0, 6]} />
        <meshStandardMaterial color="#5A4130" flatShading roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        ref={crownRef}
        args={[undefined, undefined, trees.length]}
        castShadow={shadows}
      >
        <icosahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color="#2F5D4A" flatShading roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

/** Instanced glowing European streetlamps lining the main boulevards. */
function BoulevardStreetlamps() {
  const postsRef = useRef<InstancedMesh>(null);
  const bulbsRef = useRef<InstancedMesh>(null);

  const lamps = useMemo<[number, number][]>(() => {
    const out: [number, number][] = [];
    for (const d of [-48, -32, -14, 14, 32, 48]) {
      out.push([4.6, d], [-4.6, d], [d, 4.6], [d, -4.6]);
    }
    return out;
  }, []);

  useFrame(() => {
    const posts = postsRef.current;
    const bulbs = bulbsRef.current;
    if (!posts || !bulbs || posts.userData.built) return;
    lamps.forEach(([x, z], i) => {
      _dummy.position.set(x, 1.8, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      posts.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 3.65, z);
      _dummy.updateMatrix();
      bulbs.setMatrixAt(i, _dummy.matrix);
    });
    posts.instanceMatrix.needsUpdate = true;
    bulbs.instanceMatrix.needsUpdate = true;
    posts.userData.built = true;
  });

  return (
    <group>
      <instancedMesh ref={postsRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.05, 0.08, 3.6, 6]} />
        <meshStandardMaterial color="#27322E" roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={bulbsRef} args={[undefined, undefined, lamps.length]}>
        <icosahedronGeometry args={[0.24, 1]} />
        <meshBasicMaterial color="#FFE3A1" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/** Animated German Straßenbahn tram gliding around the central City Centre ring road. */
function CityTram({ motion, shadows }: { motion: boolean; shadows: boolean }) {
  const tramRef = useRef<Group>(null);

  useFrame((state) => {
    const g = tramRef.current;
    if (!g) return;
    const t = motion ? state.clock.elapsedTime * 0.14 : 0.4;
    const half = 21.5;
    const sideLen = half * 2;
    const perimeter = sideLen * 4;
    const dist = (t * 28) % perimeter;

    let x = -half;
    let z = -half;
    let rotY = Math.PI / 2;
    if (dist < sideLen) {
      x = -half + dist;
      z = -half;
      rotY = Math.PI / 2;
    } else if (dist < sideLen * 2) {
      x = half;
      z = -half + (dist - sideLen);
      rotY = 0;
    } else if (dist < sideLen * 3) {
      x = half - (dist - sideLen * 2);
      z = half;
      rotY = -Math.PI / 2;
    } else {
      x = -half;
      z = half - (dist - sideLen * 3);
      rotY = Math.PI;
    }
    g.position.set(x, 0.05, z);
    g.rotation.y = rotY;
  });

  return (
    <group ref={tramRef}>
      <mesh position={[0, 1.15, 0]} castShadow={shadows}>
        <boxGeometry args={[1.9, 2.0, 6.2]} />
        <meshStandardMaterial color="#D7B56D" roughness={0.42} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.48, 0]}>
        <boxGeometry args={[1.94, 0.42, 6.24]} />
        <meshStandardMaterial color="#173C30" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <boxGeometry args={[1.96, 0.65, 5.2]} />
        <meshBasicMaterial color="#FFF3D2" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Instanced ambient German city walkers strolling along sidewalks for living urban energy. */
function AmbientPedestrians({ count, motion }: { count: number; motion: boolean }) {
  const bodyRef = useRef<InstancedMesh>(null);
  const headRef = useRef<InstancedMesh>(null);

  const walkers = useMemo(() => {
    const rand = seeded(612);
    return Array.from({ length: count }, (_, i) => ({
      axis: i % 2 === 0 ? "x" : "z",
      lane: (i % 4 < 2 ? 1 : -1) * (i % 3 === 0 ? 5.2 : 17.5),
      offset: between(rand, -48, 48),
      speed: between(rand, 1.4, 2.5) * (i % 2 === 0 ? 1 : -1),
      phase: rand() * Math.PI * 2,
    }));
  }, [count]);

  useFrame((state) => {
    const bodies = bodyRef.current;
    const heads = headRef.current;
    if (!bodies || !heads) return;
    const t = motion ? state.clock.elapsedTime : 0;
    walkers.forEach((w, i) => {
      const travel = ((((w.offset + t * w.speed + 55) % 110) + 110) % 110) - 55;
      const x = w.axis === "x" ? travel : w.lane;
      const z = w.axis === "z" ? travel : w.lane;
      const bob = motion ? Math.abs(Math.sin(t * 5.2 + w.phase)) * 0.06 : 0;

      _dummy.position.set(x, 0.72 + bob, z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      bodies.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(x, 1.54 + bob, z);
      _dummy.updateMatrix();
      heads.setMatrixAt(i, _dummy.matrix);
    });
    bodies.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.18, 0.22, 1.22, 8]} />
        <meshStandardMaterial color="#384D47" roughness={0.82} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <icosahedronGeometry args={[0.16, 1]} />
        <meshStandardMaterial color="#EBD6BE" roughness={0.68} />
      </instancedMesh>
    </group>
  );
}

/** Towering golden sky-beacon marking the active German mission destination across the city. */
function MissionBeaconPillar({
  position,
  motion,
}: {
  position: [number, number];
  motion: boolean;
}) {
  const ringRef = useRef<Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current || !motion) return;
    const t = state.clock.elapsedTime;
    const s = 1 + Math.sin(t * 2.6) * 0.16;
    ringRef.current.scale.set(s, s, 1);
  });
  return (
    <group position={[position[0], 0.08, position[1]]}>
      <mesh ref={ringRef} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[1.35, 1.75, 36]} />
        <meshBasicMaterial color={archPalette.light} toneMapped={false} />
      </mesh>
      <mesh position={[0, 14, 0]}>
        <cylinderGeometry args={[0.25, 0.75, 28, 16, 1, true]} />
        <meshBasicMaterial
          color={archPalette.light}
          transparent
          opacity={0.14}
          side={DoubleSide}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Instanced falling rain streaks or drifting alpine snow centered around the player. */
function WeatherParticles({
  mode,
  count,
  playerRef,
  motion,
}: {
  mode: Exclude<WeatherMode, "clear">;
  count: number;
  playerRef: RefObject<PlayerTransformState>;
  motion: boolean;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const drops = useMemo(() => {
    const rand = seeded(991);
    return Array.from({ length: count }, () => ({
      ox: between(rand, -22, 22),
      oy: between(rand, 0, 18),
      oz: between(rand, -22, 22),
      speed: mode === "rain" ? between(rand, 14, 20) : between(rand, 1.4, 2.8),
      phase: rand() * Math.PI * 2,
    }));
  }, [count, mode]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0;
    const px = playerRef.current.x;
    const pz = playerRef.current.z;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]!;
      const y = ((d.oy - t * d.speed) % 18 + 18) % 18;
      const sway = mode === "snow" ? Math.sin(t * 1.6 + d.phase) * 0.75 : 0;
      _dummy.position.set(px + d.ox + sway, y, pz + d.oz);
      _dummy.rotation.set(0, 0, mode === "rain" ? 0.1 : 0);
      if (mode === "rain") {
        _dummy.scale.set(0.025, 0.55, 0.025);
      } else {
        _dummy.scale.setScalar(0.075);
      }
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      {mode === "rain" ? <boxGeometry args={[1, 1, 1]} /> : <octahedronGeometry args={[1, 0]} />}
      <meshBasicMaterial
        color={mode === "rain" ? "#CFE2F2" : "#FFFDF8"}
        transparent
        opacity={mode === "rain" ? 0.42 : 0.82}
        depthWrite={false}
      />
    </instancedMesh>
  );
}
