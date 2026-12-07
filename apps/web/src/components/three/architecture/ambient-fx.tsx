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
  motion = true,
}: {
  count?: number;
  radius?: number;
  seed?: number;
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
      <meshBasicMaterial color="#FFF7E6" transparent opacity={0.85} toneMapped={false} />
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
