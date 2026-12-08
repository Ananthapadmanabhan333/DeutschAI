"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  CatmullRomCurve3,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
  type Group,
} from "three";

import type { Vec3 } from "./geometry";
import { archPalette } from "./palette";
import { between, seeded } from "./random";

/**
 * Procedural atmospheric animations built on the brand palette (ivory, emerald, gold,
 * terracotta). Every effect pauses cleanly when `motion` is false (`prefers-reduced-motion`)
 * and uses instancing or minimal low-poly primitives so frame times stay tiny.
 */

const _dummy = new Object3D();
const _pos = new Vector3();
const _tangent = new Vector3();

/** Subtle evening stars arching high in the dusk sky dome. */
export function TwilightStars({
  count = 44,
  radius = 62,
  seed = 101,
  opacity = 0.85,
  motion = true,
}: {
  count?: number;
  radius?: number;
  seed?: number;
  opacity?: number;
  motion?: boolean;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const stars = useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: count }, () => {
      const theta = rand() * Math.PI * 2;
      const phi = between(rand, 0.28, 1.15); // upper hemisphere only
      return {
        x: Math.cos(theta) * Math.cos(phi) * radius,
        y: Math.sin(phi) * radius,
        z: Math.sin(theta) * Math.cos(phi) * radius,
        baseScale: between(rand, 0.14, 0.3),
        phase: rand() * Math.PI * 2,
        speed: between(rand, 0.7, 1.8),
      };
    });
  }, [count, radius, seed]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i]!;
      const twinkle = motion ? 0.65 + 0.45 * Math.sin(t * s.speed + s.phase) : 0.85;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.scale.setScalar(s.baseScale * twinkle);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#FFF7E6" transparent opacity={opacity} toneMapped={false} />
    </instancedMesh>
  );
}

/** Instanced champagne-gold fireflies drifting softly above streets and meadows. */
export function GoldenFireflies({
  count = 28,
  center = [0, 1.8, 0],
  spread = [18, 2.6, 14],
  seed = 202,
  size = 0.075,
  motion = true,
}: {
  count?: number;
  center?: Vec3;
  spread?: Vec3;
  seed?: number;
  size?: number;
  motion?: boolean;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const flies = useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: count }, () => ({
      bx: center[0] + between(rand, -spread[0] / 2, spread[0] / 2),
      by: center[1] + between(rand, -spread[1] / 2, spread[1] / 2),
      bz: center[2] + between(rand, -spread[2] / 2, spread[2] / 2),
      ampX: between(rand, 0.35, 1.15),
      ampY: between(rand, 0.2, 0.65),
      ampZ: between(rand, 0.35, 1.15),
      freqX: between(rand, 0.25, 0.65),
      freqY: between(rand, 0.4, 0.9),
      freqZ: between(rand, 0.2, 0.55),
      phase: rand() * Math.PI * 2,
    }));
  }, [count, center, spread, seed]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0;
    for (let i = 0; i < flies.length; i++) {
      const f = flies[i]!;
      const x = f.bx + Math.sin(t * f.freqX + f.phase) * f.ampX;
      const y = f.by + Math.sin(t * f.freqY + f.phase * 1.3) * f.ampY;
      const z = f.bz + Math.cos(t * f.freqZ + f.phase * 0.7) * f.ampZ;
      const pulse = motion ? 0.55 + 0.55 * Math.sin(t * 2.1 + f.phase) : 0.75;
      _dummy.position.set(x, y, z);
      _dummy.scale.setScalar(size * pulse);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={archPalette.light} transparent opacity={0.92} toneMapped={false} />
    </instancedMesh>
  );
}

/** Gentle stylized ivory smoke puffs rising from timbered house chimneys. */
export function ChimneySmoke({ chimneys, motion = true }: { chimneys: Vec3[]; motion?: boolean }) {
  const puffsPerChimney = 5;
  const total = chimneys.length * puffsPerChimney;
  const meshRef = useRef<InstancedMesh>(null);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh || total === 0) return;
    const t = motion ? state.clock.elapsedTime : 0.4;
    let idx = 0;
    for (let c = 0; c < chimneys.length; c++) {
      const [cx, cy, cz] = chimneys[c]!;
      for (let p = 0; p < puffsPerChimney; p++) {
        const cycle = (t * 0.24 + p / puffsPerChimney + c * 0.19) % 1;
        const rise = cycle * 2.3;
        const driftX = Math.sin(cycle * Math.PI * 2 + c) * 0.24 + cycle * 0.55;
        const driftZ = Math.cos(cycle * Math.PI * 1.5 + p) * 0.14;
        // Fade smoothly in and out via scale envelope
        const env = Math.sin(cycle * Math.PI);
        const radius = (0.1 + cycle * 0.24) * env;
        _dummy.position.set(cx + driftX, cy + rise, cz + driftZ);
        _dummy.rotation.set(cycle * 1.5, cycle * 2.1, 0);
        _dummy.scale.setScalar(Math.max(0.001, radius));
        _dummy.updateMatrix();
        mesh.setMatrixAt(idx++, _dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (total === 0) return null;
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, total]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#F7F2E9" transparent opacity={0.34} depthWrite={false} />
    </instancedMesh>
  );
}

/**
 * Animated pulsing double concentric gold waypoint ring + soft vertical halo
 * marking the active CEFR district on the 3D learning map.
 */
export function WaypointBeacon({
  position,
  radius = 6.2,
  motion = true,
}: {
  position: Vec3;
  radius?: number;
  motion?: boolean;
}) {
  const pulseRef = useRef<Mesh>(null);
  const pulseMatRef = useRef<MeshBasicMaterial>(null);
  const auraRef = useRef<Mesh>(null);

  useFrame((state) => {
    const t = motion ? state.clock.elapsedTime : 0;
    if (pulseRef.current && pulseMatRef.current) {
      const cycle = (t * 0.55) % 1;
      const scale = 1 + cycle * 0.34;
      pulseRef.current.scale.set(scale, scale, 1);
      pulseMatRef.current.opacity = motion ? (1 - cycle) * 0.72 : 0.4;
    }
    if (auraRef.current) {
      auraRef.current.rotation.y = t * 0.25;
      const breath = motion ? 1 + Math.sin(t * 1.6) * 0.08 : 1;
      auraRef.current.scale.set(1, breath, 1);
    }
  });

  return (
    <group position={[position[0], position[1] + 0.07, position[2]]}>
      {/* Crisp inner gold ring */}
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[radius - 0.24, radius, 64]} />
        <meshBasicMaterial
          color={archPalette.light}
          transparent
          opacity={0.92}
          toneMapped={false}
        />
      </mesh>
      {/* Expanding radar-like gold pulse ring */}
      <mesh ref={pulseRef} rotation-x={-Math.PI / 2} position-y={0.02}>
        <ringGeometry args={[radius - 0.14, radius + 0.06, 64]} />
        <meshBasicMaterial
          ref={pulseMatRef}
          color={archPalette.light}
          transparent
          opacity={0.6}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      {/* Soft luminous golden cylinder aura */}
      <mesh ref={auraRef} position-y={0.9}>
        <cylinderGeometry args={[radius * 0.94, radius * 0.98, 1.8, 48, 1, true]} />
        <meshBasicMaterial
          color={archPalette.light}
          transparent
          opacity={0.09}
          side={DoubleSide}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Miniature procedural German regional train (Regionalbahn) gliding along the CEFR
 * journey route from A1 village through A2 station, B1 museum, B2 offices to C1 hill.
 */
export function JourneyTrain({ points, motion = true }: { points: Vec3[]; motion?: boolean }) {
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y + 0.26, z))),
    [points],
  );
  const locoRef = useRef<Group>(null);
  const car1Ref = useRef<Group>(null);
  const car2Ref = useRef<Group>(null);

  useFrame((state) => {
    const t = motion ? (state.clock.elapsedTime * 0.036) % 1 : 0.28;
    const cars = [
      { ref: locoRef, offset: 0 },
      { ref: car1Ref, offset: 0.026 },
      { ref: car2Ref, offset: 0.052 },
    ];
    for (const car of cars) {
      const group = car.ref.current;
      if (!group) continue;
      // Smooth ping-pong along the scenic route so it never snaps
      const raw = (t - car.offset + 2) % 2;
      const u = raw <= 1 ? raw : 2 - raw;
      const clamped = Math.max(0.005, Math.min(0.995, u));
      curve.getPointAt(clamped, _pos);
      curve.getTangentAt(clamped, _tangent);
      if (raw > 1) _tangent.negate();
      group.position.copy(_pos);
      group.lookAt(_pos.x + _tangent.x, _pos.y + _tangent.y, _pos.z + _tangent.z);
    }
  });

  return (
    <group>
      {/* Locomotive in terracotta + ivory stripe + glowing warm headlamp */}
      <group ref={locoRef}>
        <mesh position={[0, 0.24, 0]}>
          <boxGeometry args={[0.48, 0.42, 1.1]} />
          <meshStandardMaterial color="#B85C38" flatShading roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.48, -0.05]}>
          <boxGeometry args={[0.42, 0.1, 0.92]} />
          <meshStandardMaterial color="#3F4A46" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.28, 0.56]}>
          <boxGeometry args={[0.32, 0.14, 0.04]} />
          <meshBasicMaterial color={archPalette.light} toneMapped={false} />
        </mesh>
      </group>
      {/* Carriage 1 in ivory + emerald band + lit windows */}
      <group ref={car1Ref}>
        <mesh position={[0, 0.23, 0]}>
          <boxGeometry args={[0.46, 0.38, 0.98]} />
          <meshStandardMaterial color="#F7F2E9" flatShading roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.48, 0.1, 0.99]} />
          <meshStandardMaterial color="#173C30" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[0.48, 0.11, 0.72]} />
          <meshBasicMaterial color={archPalette.light} toneMapped={false} />
        </mesh>
      </group>
      {/* Carriage 2 */}
      <group ref={car2Ref}>
        <mesh position={[0, 0.23, 0]}>
          <boxGeometry args={[0.46, 0.38, 0.98]} />
          <meshStandardMaterial color="#F7F2E9" flatShading roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <boxGeometry args={[0.48, 0.1, 0.99]} />
          <meshStandardMaterial color="#173C30" flatShading roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.29, 0]}>
          <boxGeometry args={[0.48, 0.11, 0.72]} />
          <meshBasicMaterial color={archPalette.light} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Luminous golden motes flowing gently along the A1 -> C1 path. */
export function PathParticles({
  points,
  count = 26,
  motion = true,
}: {
  points: Vec3[];
  count?: number;
  motion?: boolean;
}) {
  const curve = useMemo(
    () => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y + 0.18, z))),
    [points],
  );
  const meshRef = useRef<InstancedMesh>(null);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime * 0.055 : 0;
    for (let i = 0; i < count; i++) {
      const u = (i / count + t) % 1;
      curve.getPointAt(u, _pos);
      const bob = motion ? Math.sin(state.clock.elapsedTime * 2.2 + i * 1.4) * 0.14 : 0;
      const scale = 0.08 + 0.04 * Math.sin(u * Math.PI);
      _dummy.position.set(_pos.x, _pos.y + 0.15 + bob, _pos.z);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={archPalette.light} transparent opacity={0.88} toneMapped={false} />
    </instancedMesh>
  );
}

/** Warm curling steam wisps rising above stove pots, coffee cups, or tea in vocabulary rooms. */
export function WarmSteam({ origins, motion = true }: { origins: Vec3[]; motion?: boolean }) {
  const wispsPerOrigin = 4;
  const total = origins.length * wispsPerOrigin;
  const meshRef = useRef<InstancedMesh>(null);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh || total === 0) return;
    const t = motion ? state.clock.elapsedTime : 0.35;
    let idx = 0;
    for (let o = 0; o < origins.length; o++) {
      const [ox, oy, oz] = origins[o]!;
      for (let w = 0; w < wispsPerOrigin; w++) {
        const cycle = (t * 0.42 + w / wispsPerOrigin + o * 0.27) % 1;
        const rise = cycle * 0.52;
        const sway = Math.sin(cycle * Math.PI * 2 + o + w) * 0.045;
        const env = Math.sin(cycle * Math.PI);
        const s = (0.025 + cycle * 0.04) * env;
        _dummy.position.set(ox + sway, oy + rise, oz + sway * 0.5);
        _dummy.scale.setScalar(Math.max(0.001, s));
        _dummy.updateMatrix();
        mesh.setMatrixAt(idx++, _dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (total === 0) return null;
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, total]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#FFF8EE" transparent opacity={0.36} depthWrite={false} />
    </instancedMesh>
  );
}

/** Sunlit dust motes floating lazily through indoor vocabulary rooms. */
export function RoomDustMotes({
  count = 24,
  spread = [5.2, 2.4, 4.2],
  center = [0, 1.5, 0],
  motion = true,
}: {
  count?: number;
  spread?: Vec3;
  center?: Vec3;
  motion?: boolean;
}) {
  const meshRef = useRef<InstancedMesh>(null);
  const motes = useMemo(() => {
    const rand = seeded(307);
    return Array.from({ length: count }, () => ({
      bx: center[0] + between(rand, -spread[0] / 2, spread[0] / 2),
      by: center[1] + between(rand, -spread[1] / 2, spread[1] / 2),
      bz: center[2] + between(rand, -spread[2] / 2, spread[2] / 2),
      phase: rand() * Math.PI * 2,
      speed: between(rand, 0.25, 0.6),
    }));
  }, [count, center, spread]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i]!;
      _dummy.position.set(
        m.bx + Math.sin(t * m.speed + m.phase) * 0.22,
        m.by + Math.cos(t * m.speed * 0.8 + m.phase) * 0.16,
        m.bz + Math.sin(t * m.speed * 0.6 + m.phase * 1.4) * 0.18,
      );
      const pulse = motion ? 0.6 + 0.4 * Math.sin(t * 1.3 + m.phase) : 0.7;
      _dummy.scale.setScalar(0.018 * pulse);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#FFF3D6" transparent opacity={0.55} depthWrite={false} />
    </instancedMesh>
  );
}

/** Pulsing champagne-gold halo ring beneath the chosen object in a vocabulary room. */
export function SelectionHalo({
  position,
  radius,
  motion = true,
}: {
  position: Vec3;
  radius: number;
  motion?: boolean;
}) {
  const ringRef = useRef<Mesh>(null);
  const matRef = useRef<MeshBasicMaterial>(null);

  useEffect(() => {
    if (ringRef.current) ringRef.current.scale.set(1, 1, 1);
  }, [position]);

  useFrame((state) => {
    if (!ringRef.current || !matRef.current) return;
    const t = motion ? state.clock.elapsedTime : 0;
    const pulse = motion ? 1 + 0.14 * Math.sin(t * 2.8) : 1;
    ringRef.current.scale.set(pulse, pulse, 1);
    matRef.current.opacity = motion ? 0.55 + 0.28 * Math.sin(t * 2.8) : 0.7;
  });

  const r = Math.max(0.14, radius * 1.12);
  return (
    <mesh
      ref={ringRef}
      position={[position[0], position[1] + 0.015, position[2]]}
      rotation-x={-Math.PI / 2}
    >
      <ringGeometry args={[r * 0.84, r, 48]} />
      <meshBasicMaterial
        ref={matRef}
        color={archPalette.light}
        transparent
        opacity={0.75}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * Glowing celestial sun or twilight moon orb with concentric atmospheric halo rings
 * floating along the sky dome direction.
 */
export function SunCorona({
  direction = [10, 7, 14],
  distance = 56,
  coreColor = "#FFE4B3",
  haloColor = "#F0C893",
  radius = 3.2,
  motion = true,
}: {
  direction?: Vec3;
  distance?: number;
  coreColor?: string;
  haloColor?: string;
  radius?: number;
  motion?: boolean;
}) {
  const outerRef = useRef<Mesh>(null);
  const pos = useMemo<Vec3>(() => {
    const v = new Vector3(...direction).normalize().multiplyScalar(distance);
    return [v.x, v.y, v.z];
  }, [direction, distance]);

  useFrame((state) => {
    if (!outerRef.current) return;
    const t = motion ? state.clock.elapsedTime : 0;
    const breath = motion ? 1 + Math.sin(t * 0.7) * 0.06 : 1;
    outerRef.current.scale.setScalar(breath);
  });

  return (
    <group position={pos}>
      <mesh>
        <icosahedronGeometry args={[radius, 2]} />
        <meshBasicMaterial color={coreColor} fog={false} toneMapped={false} />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[radius * 1.65, 2]} />
        <meshBasicMaterial
          color={haloColor}
          transparent
          opacity={0.28}
          fog={false}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={outerRef}>
        <icosahedronGeometry args={[radius * 2.5, 2]} />
        <meshBasicMaterial
          color={haloColor}
          transparent
          opacity={0.11}
          fog={false}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Minimal instanced low-poly alpine swallows gliding in slow circles above castles,
 * valleys, and hilltop campuses with rhythmic wing beats.
 */
export function SoaringBirds({
  count = 7,
  center = [12, 9.5, -8],
  radius = 11,
  seed = 509,
  motion = true,
}: {
  count?: number;
  center?: Vec3;
  radius?: number;
  seed?: number;
  motion?: boolean;
}) {
  const leftRef = useRef<InstancedMesh>(null);
  const rightRef = useRef<InstancedMesh>(null);

  const birds = useMemo(() => {
    const rand = seeded(seed);
    return Array.from({ length: count }, () => ({
      r: radius * between(rand, 0.55, 1.2),
      yOff: between(rand, -1.6, 2.2),
      speed: between(rand, 0.14, 0.28),
      phase: rand() * Math.PI * 2,
      flapSpeed: between(rand, 4.2, 6.2),
      scale: between(rand, 0.16, 0.28),
    }));
  }, [count, radius, seed]);

  useFrame((state) => {
    const left = leftRef.current;
    const right = rightRef.current;
    if (!left || !right) return;
    const t = motion ? state.clock.elapsedTime : 1.2;
    for (let i = 0; i < birds.length; i++) {
      const b = birds[i]!;
      const angle = t * b.speed + b.phase;
      const x = center[0] + Math.cos(angle) * b.r;
      const y = center[1] + b.yOff + Math.sin(t * 0.7 + b.phase) * 0.55;
      const z = center[2] + Math.sin(angle) * b.r;
      const heading = -angle;
      const flap = motion ? Math.sin(t * b.flapSpeed + b.phase) * 0.45 : 0.15;

      // Left wing
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, heading, flap);
      _dummy.scale.set(b.scale * 1.4, b.scale * 0.14, b.scale * 0.55);
      _dummy.translateX(-0.55);
      _dummy.updateMatrix();
      left.setMatrixAt(i, _dummy.matrix);

      // Right wing
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, heading, -flap);
      _dummy.scale.set(b.scale * 1.4, b.scale * 0.14, b.scale * 0.55);
      _dummy.translateX(0.55);
      _dummy.updateMatrix();
      right.setMatrixAt(i, _dummy.matrix);
    }
    left.instanceMatrix.needsUpdate = true;
    right.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={leftRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#1F342C" />
      </instancedMesh>
      <instancedMesh ref={rightRef} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#1F342C" />
      </instancedMesh>
    </group>
  );
}

/**
 * Classic wrought-iron German Altstadt street lanterns with glowing champagne-gold lamps
 * and subtle warm light pools cast onto the cobblestones below.
 */
export function StreetLanterns({
  positions,
  glowBoost = 1,
}: {
  positions: Vec3[];
  glowBoost?: number;
}) {
  if (positions.length === 0) return null;
  return (
    <group>
      {positions.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          {/* Iron post */}
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.025, 0.04, 1.04, 6]} />
            <meshStandardMaterial color="#2A3531" flatShading roughness={0.85} />
          </mesh>
          {/* Lantern cap */}
          <mesh position={[0, 1.16, 0]}>
            <coneGeometry args={[0.11, 0.1, 6]} />
            <meshStandardMaterial color="#2A3531" flatShading roughness={0.85} />
          </mesh>
          {/* Warm glowing lantern glass */}
          <mesh position={[0, 1.06, 0]}>
            <cylinderGeometry args={[0.075, 0.055, 0.15, 6]} />
            <meshBasicMaterial color="#FFE3A1" toneMapped={false} />
          </mesh>
          {/* Soft warm halo around lantern */}
          <mesh position={[0, 1.06, 0]}>
            <icosahedronGeometry args={[0.2 * glowBoost, 1]} />
            <meshBasicMaterial
              color={archPalette.light}
              transparent
              opacity={Math.min(0.45, 0.24 * glowBoost)}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
          {/* Ground light pool */}
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.014, 0]}>
            <circleGeometry args={[0.72 * glowBoost, 20]} />
            <meshBasicMaterial
              color="#F5CC7B"
              transparent
              opacity={Math.min(0.32, 0.16 * glowBoost)}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Occasional delicate golden shooting star streaking across the twilight or night sky dome. */
export function ShootingStar({
  radius = 52,
  period = 9.5,
  motion = true,
  visible = true,
}: {
  radius?: number;
  period?: number;
  motion?: boolean;
  visible?: boolean;
}) {
  const groupRef = useRef<Group>(null);
  const matRef = useRef<MeshBasicMaterial>(null);

  useFrame((state) => {
    if (!groupRef.current || !matRef.current) return;
    if (!motion || !visible) {
      groupRef.current.visible = false;
      return;
    }
    const cycle = (state.clock.elapsedTime % period) / period;
    // Active only during the first 12% of each cycle
    if (cycle > 0.12) {
      groupRef.current.visible = false;
      return;
    }
    const u = cycle / 0.12;
    groupRef.current.visible = true;
    const x = -radius * 0.45 + u * radius * 0.95;
    const y = radius * 0.56 - u * radius * 0.22;
    const z = -radius * 0.52 + u * radius * 0.14;
    groupRef.current.position.set(x, y, z);
    groupRef.current.rotation.set(0, -0.15, -0.24);
    matRef.current.opacity = Math.sin(u * Math.PI) * 0.95;
  });

  return (
    <group ref={groupRef} visible={false}>
      <mesh>
        <boxGeometry args={[3.4, 0.09, 0.09]} />
        <meshBasicMaterial
          ref={matRef}
          color="#FFF7DC"
          transparent
          opacity={0}
          fog={false}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * Faceted emerald-teal water surface with subtle shimmering light glints and drifting
 * golden architectural reflections — ideal for River Spree or Monschau valley scenes.
 */
export function ShimmeringWater({
  size = [32, 14],
  position = [0, 0.02, 0],
  color = "#1A4338",
  shimmerCount = 26,
  motion = true,
}: {
  size?: [number, number];
  position?: Vec3;
  color?: string;
  shimmerCount?: number;
  motion?: boolean;
}) {
  const glintsRef = useRef<InstancedMesh>(null);
  const glints = useMemo(() => {
    const rand = seeded(713);
    return Array.from({ length: shimmerCount }, () => ({
      x: between(rand, -size[0] * 0.42, size[0] * 0.42),
      z: between(rand, -size[1] * 0.42, size[1] * 0.42),
      w: between(rand, 0.35, 1.35),
      phase: rand() * Math.PI * 2,
      speed: between(rand, 0.9, 2.2),
    }));
  }, [size, shimmerCount]);

  useFrame((state) => {
    const mesh = glintsRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0;
    for (let i = 0; i < glints.length; i++) {
      const g = glints[i]!;
      const wave = motion ? 0.55 + 0.45 * Math.sin(t * g.speed + g.phase) : 0.7;
      _dummy.position.set(
        position[0] + g.x + (motion ? Math.sin(t * 0.4 + g.phase) * 0.18 : 0),
        position[1] + 0.015,
        position[2] + g.z,
      );
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(g.w * wave, 0.08, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <mesh position={position} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[size[0], size[1], 12, 8]} />
        <meshStandardMaterial color={color} roughness={0.28} metalness={0.35} flatShading />
      </mesh>
      <instancedMesh
        ref={glintsRef}
        args={[undefined, undefined, shimmerCount]}
        frustumCulled={false}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          color="#F4D38B"
          transparent
          opacity={0.38}
          toneMapped={false}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/** Celebratory rising champagne-gold sparks above completed CEFR districts on the Learning Map. */
export function CompletionCrown({
  position,
  radius = 4.2,
  motion = true,
}: {
  position: Vec3;
  radius?: number;
  motion?: boolean;
}) {
  const count = 14;
  const meshRef = useRef<InstancedMesh>(null);
  const sparks = useMemo(() => {
    const rand = seeded(809);
    return Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2 + between(rand, -0.2, 0.2),
      r: radius * between(rand, 0.45, 0.95),
      offset: rand(),
      speed: between(rand, 0.18, 0.34),
    }));
  }, [radius]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = motion ? state.clock.elapsedTime : 0.3;
    for (let i = 0; i < count; i++) {
      const s = sparks[i]!;
      const u = (t * s.speed + s.offset) % 1;
      const x = position[0] + Math.cos(s.angle + u * 0.6) * s.r;
      const y = position[1] + 0.6 + u * 4.4;
      const z = position[2] + Math.sin(s.angle + u * 0.6) * s.r;
      const scale = Math.sin(u * Math.PI) * 0.14;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(u * 2, u * 3, 0);
      _dummy.scale.setScalar(Math.max(0.001, scale));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#FFE29A" transparent opacity={0.85} toneMapped={false} />
    </instancedMesh>
  );
}
