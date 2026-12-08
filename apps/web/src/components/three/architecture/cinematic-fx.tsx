"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Object3D,
  ShaderMaterial,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
} from "three";

import type { Vec3 } from "./geometry";
import { archPalette } from "./palette";
import { between, seeded } from "./random";

/**
 * Cinema-grade procedural WebGL FX built purely in Three.js + GLSL shaders (zero texture
 * downloads, tiny draw-call footprint, full `prefers-reduced-motion` support).
 */

const _dummy = new Object3D();

export interface SunbeamSpec {
  position: Vec3;
  rotation?: Vec3;
  radiusTop?: number;
  radiusBottom?: number;
  length?: number;
  opacity?: number;
}

const SUNBEAM_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SUNBEAM_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    // Soft vertical fade at both top window/sky entrance and bottom floor landing
    float vertical = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
    // Soft cylinder edge falloff so beam edges never look polygonal
    float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.55);
    // Gentle atmospheric shimmer bands drifting through the light shaft
    float shimmer = 0.86 + 0.14 * sin(vUv.x * 18.8495 + uTime * 0.45) * sin(vUv.y * 6.2831 - uTime * 0.3);
    float alpha = vertical * edge * shimmer * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/**
 * Soft additive volumetric sunbeams (god rays) slicing diagonally across interiors or
 * pouring over alpine landmarks.
 */
export function VolumetricSunbeams({
  beams,
  color = "#FFE4B5",
  motion = true,
}: {
  beams: SunbeamSpec[];
  color?: string;
  motion?: boolean;
}) {
  const groupRef = useRef<Group>(null);
  const materials = useMemo(
    () =>
      beams.map(
        (b) =>
          new ShaderMaterial({
            vertexShader: SUNBEAM_VERTEX,
            fragmentShader: SUNBEAM_FRAGMENT,
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            side: DoubleSide,
            uniforms: {
              uColor: { value: new Color(color) },
              uOpacity: { value: b.opacity ?? 0.14 },
              uTime: { value: 0 },
            },
          }),
      ),
    [beams, color],
  );

  useEffect(() => {
    return () => {
      for (const m of materials) m.dispose();
    };
  }, [materials]);

  useFrame((state) => {
    const group = groupRef.current;
    if (!motion || !group) return;
    const t = state.clock.elapsedTime;
    group.children.forEach((child, i) => {
      const mat = (child as Mesh).material as ShaderMaterial | undefined;
      if (mat?.uniforms?.uTime) {
        mat.uniforms.uTime.value = t + i * 1.7;
      }
    });
  });

  if (beams.length === 0) return null;
  return (
    <group ref={groupRef}>
      {beams.map((beam, i) => (
        <mesh
          key={i}
          position={beam.position}
          rotation={beam.rotation ?? [0, 0, -0.32]}
          material={materials[i]}
          renderOrder={3}
        >
          <cylinderGeometry
            args={[
              beam.radiusTop ?? 0.45,
              beam.radiusBottom ?? 1.45,
              beam.length ?? 4.8,
              20,
              1,
              true,
            ]}
          />
        </mesh>
      ))}
    </group>
  );
}

const MIST_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MIST_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float radial = smoothstep(1.0, 0.18, length(centered));
    vec2 flow = vUv * 4.2 + vec2(uTime * 0.035, -uTime * 0.018);
    float n = fbm(flow);
    float wisps = smoothstep(0.32, 0.78, n);
    gl_FragColor = vec4(uColor, radial * wisps * uOpacity);
  }
`;

/**
 * Drifting procedural GLSL valley mist plane that adds lush atmospheric depth between hills,
 * river valleys, and medieval spires without a single image texture.
 */
export function AlpineMistLayer({
  position = [0, 0.65, -4],
  size = [68, 48],
  color = "#F3E4CB",
  opacity = 0.24,
  motion = true,
}: {
  position?: Vec3;
  size?: [number, number];
  color?: string;
  opacity?: number;
  motion?: boolean;
}) {
  const meshRef = useRef<Mesh>(null);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: MIST_VERTEX,
        fragmentShader: MIST_FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new Color(color) },
          uOpacity: { value: opacity },
          uTime: { value: 0 },
        },
      }),
    [color, opacity],
  );

  useEffect(() => {
    return () => material.dispose();
  }, [material]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!motion || !mesh) return;
    const mat = mesh.material as ShaderMaterial | undefined;
    if (mat?.uniforms?.uTime) {
      mat.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      rotation-x={-Math.PI / 2}
      material={material}
      renderOrder={2}
    >
      <planeGeometry args={[size[0], size[1], 1, 1]} />
    </mesh>
  );
}

/**
 * Real-time 3D champagne-gold & emerald celebration particle burst triggered whenever the
 * learner nails a 3D Drill challenge or completes a German mission objective.
 */
export function CelebrationBurst3D({
  origin,
  trigger,
  motion = true,
}: {
  origin: Vec3;
  trigger: number;
  motion?: boolean;
}) {
  const count = 34;
  const meshRef = useRef<InstancedMesh>(null);
  const startTimeRef = useRef<number>(-99);
  const lastTriggerRef = useRef<number>(trigger);

  const particles = useMemo(() => {
    const rand = seeded(919);
    return Array.from({ length: count }, () => {
      const angle = rand() * Math.PI * 2;
      const speed = between(rand, 0.8, 2.3);
      return {
        vx: Math.cos(angle) * speed,
        vy: between(rand, 1.8, 3.6),
        vz: Math.sin(angle) * speed,
        spin: between(rand, 2, 7),
        size: between(rand, 0.032, 0.068),
      };
    });
  }, []);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (trigger !== lastTriggerRef.current) {
      lastTriggerRef.current = trigger;
      startTimeRef.current = state.clock.elapsedTime;
    }
    const elapsed = state.clock.elapsedTime - startTimeRef.current;
    const active = motion && trigger > 0 && elapsed >= 0 && elapsed < 1.65;
    mesh.visible = active;
    if (!active) return;

    const u = elapsed / 1.65;
    const fade = Math.sin((1 - u) * Math.PI * 0.5);
    for (let i = 0; i < count; i++) {
      const p = particles[i]!;
      const x = origin[0] + p.vx * elapsed * 0.65;
      const y = origin[1] + p.vy * elapsed - 2.4 * elapsed * elapsed;
      const z = origin[2] + p.vz * elapsed * 0.65;
      _dummy.position.set(x, Math.max(0.05, y), z);
      _dummy.rotation.set(elapsed * p.spin, elapsed * p.spin * 0.7, 0);
      _dummy.scale.setScalar(Math.max(0.001, p.size * fade));
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, count]}
      visible={false}
      frustumCulled={false}
    >
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color={archPalette.light} toneMapped={false} />
    </instancedMesh>
  );
}

/**
 * Expanding luminous acoustic rings pulsing around the 3D AI Tutor while speaking or
 * listening so learners immediately feel the conversational rhythm in 3D space.
 */
export function VoiceRippleRings({
  active,
  color = archPalette.light,
  motion = true,
}: {
  active: boolean;
  color?: string;
  motion?: boolean;
}) {
  const ring1 = useRef<Mesh>(null);
  const ring2 = useRef<Mesh>(null);
  const mat1 = useRef<MeshBasicMaterial>(null);
  const mat2 = useRef<MeshBasicMaterial>(null);

  useFrame((state) => {
    const t = motion ? state.clock.elapsedTime : 0;
    const pairs = [
      { mesh: ring1.current, mat: mat1.current, offset: 0 },
      { mesh: ring2.current, mat: mat2.current, offset: 0.5 },
    ];
    for (const pair of pairs) {
      if (!pair.mesh || !pair.mat) continue;
      pair.mesh.visible = active && motion;
      if (!active || !motion) continue;
      const cycle = (t * 0.85 + pair.offset) % 1;
      const s = 0.55 + cycle * 1.15;
      pair.mesh.scale.set(s, s, 1);
      pair.mesh.position.y = 0.04 + cycle * 0.55;
      pair.mat.opacity = (1 - cycle) * 0.65;
    }
  });

  return (
    <group>
      <mesh ref={ring1} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.42, 0.47, 40]} />
        <meshBasicMaterial
          ref={mat1}
          color={color}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={ring2} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.42, 0.47, 40]} />
        <meshBasicMaterial
          ref={mat2}
          color={color}
          transparent
          opacity={0}
          toneMapped={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
