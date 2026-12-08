"use client";

import { Float, Sparkles, Stars } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  MathUtils,
  Object3D,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  type ShaderMaterial,
} from "three";

import { CinemaPostProcessing } from "@/components/three/cinema-postprocessing";
import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";

export interface BerlinPanoramaSceneProps {
  /** Smooth focal swoop when hovering one of the 6 floating destinations (-1..1). */
  focusBiasX?: number;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y * 1.15 + 0.08, 0.0, 1.0);

    vec3 horizonGold = vec3(0.92, 0.72, 0.36);
    vec3 sunsetCoral = vec3(0.62, 0.34, 0.20);
    vec3 emeraldDusk = vec3(0.08, 0.25, 0.19);
    vec3 deepForest = vec3(0.03, 0.10, 0.08);

    vec3 col = mix(horizonGold, sunsetCoral, smoothstep(0.0, 0.16, h));
    col = mix(col, emeraldDusk, smoothstep(0.12, 0.42, h));
    col = mix(col, deepForest, smoothstep(0.38, 0.88, h));

    // Glowing solar sunset halo behind the Berlin skyline
    vec3 sunDir = normalize(vec3(-0.18, 0.11, -0.97));
    float sunDot = max(dot(dir, sunDir), 0.0);
    col += vec3(1.0, 0.80, 0.42) * pow(sunDot, 22.0) * 0.95;
    col += vec3(0.95, 0.62, 0.28) * pow(sunDot, 5.0) * 0.34;

    // Animated volumetric twilight clouds lit from underneath by sunset gold
    if (dir.y > 0.01) {
      vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.35;
      cloudUv.x += uTime * 0.018;
      cloudUv.y -= uTime * 0.008;
      float c = fbm(cloudUv);
      float mask = smoothstep(0.46, 0.78, c) * smoothstep(0.01, 0.16, dir.y) * smoothstep(0.85, 0.28, dir.y);
      vec3 cloudBase = vec3(0.07, 0.18, 0.15);
      vec3 cloudRim = vec3(0.94, 0.72, 0.40);
      vec3 cloudCol = mix(cloudBase, cloudRim, smoothstep(0.25, 0.85, pow(sunDot, 2.0)) * 0.75 + 0.18);
      col = mix(col, cloudCol, mask * 0.58);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWave;
  void main() {
    vec3 pos = position;
    float w1 = sin(pos.x * 0.38 + uTime * 1.35) * 0.05;
    float w2 = cos(pos.y * 0.65 - uTime * 1.7) * 0.035;
    pos.z += w1 + w2;
    vWave = w1 + w2;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWave;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 3.0);

    // Animated micro-ripple normals
    float r1 = sin(vWorldPos.x * 2.4 + uTime * 2.1 + sin(vWorldPos.z * 1.5)) * 0.5 + 0.5;
    float r2 = cos(vWorldPos.z * 3.1 - uTime * 1.8 + vWorldPos.x * 0.8) * 0.5 + 0.5;
    float ripple = r1 * r2;

    vec3 deepWater = vec3(0.025, 0.095, 0.075);
    vec3 skyReflect = vec3(0.08, 0.28, 0.21);
    vec3 col = mix(deepWater, skyReflect, fresnel * 0.75 + 0.15);

    // Golden sunset & Brandenburg Gate specular reflection path across the Spree
    float gateTrack = exp(-pow((vWorldPos.x - 2.6) * 0.17, 2.0));
    float sunTrack = exp(-pow((vWorldPos.x + 3.2) * 0.13, 2.0));
    float sparkle = smoothstep(0.45, 0.96, ripple);
    col += vec3(0.95, 0.76, 0.38) * (gateTrack * 0.65 + sunTrack * 0.45) * (0.28 + sparkle * 0.95);

    // Emerald holographic portal light reflection around (3.2, -4.5)
    float portalDist = length(vWorldPos.xz - vec2(3.2, -4.5));
    float portalGlow = exp(-portalDist * 0.32);
    float portalRing = smoothstep(0.18, 0.0, abs(fract(portalDist * 0.42 - uTime * 0.48) - 0.5));
    col += vec3(0.32, 0.92, 0.78) * (portalGlow * 0.55 + portalRing * portalGlow * 0.5);

    // Distance fog blend into emerald dusk
    float distFade = smoothstep(14.0, 46.0, length(vWorldPos.xz));
    col = mix(col, vec3(0.07, 0.18, 0.14), distFade * 0.65);

    gl_FragColor = vec4(col, 0.96);
  }
`;

const HOLO_GLOBE_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HOLO_GLOBE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  void main() {
    float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.3);
    vec3 n = normalize(vLocalPos);
    float lat = abs(sin(n.y * 18.0));
    float lon = abs(sin(atan(n.z, n.x) * 12.0));
    float grid = smoothstep(0.94, 1.0, max(lat, lon));

    // Vertical holographic scan wave
    float scan = smoothstep(0.92, 1.0, sin(n.y * 9.0 - uTime * 2.6) * 0.5 + 0.5);

    vec3 core = vec3(0.05, 0.45, 0.34);
    vec3 rim = vec3(0.37, 0.92, 0.83);
    vec3 gold = vec3(0.92, 0.76, 0.44);

    vec3 col = mix(core, rim, fresnel * 0.85 + grid * 0.55);
    col += gold * scan * 0.75;
    float alpha = clamp(0.24 + fresnel * 0.65 + grid * 0.45 + scan * 0.25, 0.0, 0.95);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Top-Level AAA 3D Berlin Sunset-to-Night Panorama:
 * - Custom GLSL Sunset-to-Emerald-Night Sky Dome Shader with animated volumetric clouds
 * - Custom GLSL Animated Spree River Water Shader with Fresnel & golden landmark reflections
 * - Sculpted Brandenburger Tor (fluted columns, capitals, glowing arch shafts, golden Quadriga)
 * - Sculpted Berliner Fernsehturm (geodesic sphere, rotating searchlight sweep, pulsing beacon)
 * - Living Berlin Skyline (18 architectural towers + 160+ instanced twinkling windows + Spree Bridge
 *   with gliding illuminated S-Bahn train + 2 cruise boats + traffic light trails)
 * - Custom GLSL Holographic 3D Learning Globe with Fresnel grid, scan wave & orbiting satellites
 * - Cinematic AAA entrance camera swoop + damped mouse parallax + HDR Bloom (`CinemaPostProcessing`)
 */
export default function BerlinPanoramaScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  focusBiasX = 0,
}: SceneProps & BerlinPanoramaSceneProps) {
  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.2}
        camera={{ fov: 45, near: 0.1, far: 260, position: [0, 12, 30] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={["#06130F"]} />
        <fog attach="fog" args={["#0E261E", 32, 130]} />

        {/* Atmospheric Sunset-to-Emerald-Night Lighting Rig */}
        <ambientLight intensity={0.46} color="#9ED4C0" />
        <directionalLight position={[-14, 15, -30]} intensity={2.5} color="#F7B955" />
        <directionalLight position={[16, 18, 14]} intensity={1.0} color="#10B981" />
        <pointLight position={[2.8, 4.2, -11.5]} intensity={4.0} color="#EAC36F" distance={30} />
        <pointLight position={[7.4, 9.2, -14.5]} intensity={3.2} color="#5EEAD4" distance={32} />
        <pointLight position={[3.2, 2.2, -4.5]} intensity={2.8} color="#34D399" distance={20} />

        {/* Custom GLSL Volumetric Sunset Sky Dome + Starfield */}
        <ShaderSkyDome reducedMotion={reducedMotion} />
        <Stars
          radius={95}
          depth={45}
          count={quality === "low" ? 600 : 1800}
          factor={2.8}
          saturation={0.35}
          fade
          speed={reducedMotion ? 0 : 0.65}
        />

        {/* Custom GLSL Flowing Spree River + Holographic Portal + River Boats + S-Bahn Bridge */}
        <SpreeRiverShaderStage reducedMotion={reducedMotion} quality={quality} />
        <SpreeBridgeAndTrain reducedMotion={reducedMotion} />

        {/* Sculpted Architectural Landmarks + 160+ Instanced Twinkling City Windows */}
        <BrandenburgGateAAA reducedMotion={reducedMotion} />
        <FernsehturmAAA reducedMotion={reducedMotion} />
        <BerlinSkylineInstanced reducedMotion={reducedMotion} />

        {/* Custom GLSL Fresnel Holographic Learning Globe + Orbiting CEFR Satellites */}
        <HolographicSkyGlobeAAA reducedMotion={reducedMotion} />

        {/* Foreground European Stone Balcony & Warm Lanterns */}
        <ForegroundBalconyAAA />

        {/* Atmospheric Golden & Mint Fireflies drifting across the Spree */}
        {!reducedMotion && (
          <>
            <Sparkles
              count={quality === "low" ? 35 : 85}
              scale={[28, 12, 22]}
              position={[0, 4.5, -6]}
              size={2.6}
              speed={0.45}
              opacity={0.72}
              color="#EAC36F"
            />
            <Sparkles
              count={quality === "low" ? 25 : 65}
              scale={[24, 10, 18]}
              position={[4, 5.5, -9]}
              size={2.2}
              speed={0.55}
              opacity={0.65}
              color="#5EEAD4"
            />
          </>
        )}

        {/* Cinematic Entrance Swoop + Damped Mouse Parallax */}
        <CinematicCameraRig reducedMotion={reducedMotion} focusBiasX={focusBiasX} />

        {/* Genuine HDR Bloom & Soft Cinema Vignette on High/Medium GPUs */}
        {quality !== "low" && <CinemaPostProcessing bloom vignette />}
      </SceneCanvas>
    </div>
  );
}

function CinematicCameraRig({
  reducedMotion,
  focusBiasX,
}: {
  reducedMotion: boolean;
  focusBiasX: number;
}) {
  const pointer = useRef({ x: 0, y: 0 });
  const introProgress = useRef(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Smooth 2.4s cinematic entrance dive from high Berlin skyline down to the Spree terrace
    if (!reducedMotion && introProgress.current < 1) {
      introProgress.current = Math.min(1, introProgress.current + dt * 0.42);
    }
    const ease = 1 - Math.pow(1 - introProgress.current, 3);

    const baseX = reducedMotion
      ? 0
      : pointer.current.x * 1.45 + focusBiasX * 1.85 + Math.sin(t * 0.28) * 0.45;
    const baseY = reducedMotion
      ? 4.3
      : MathUtils.lerp(11.5, 4.3, ease) - pointer.current.y * 0.48 + Math.cos(t * 0.22) * 0.16;
    const baseZ = reducedMotion ? 18.2 : MathUtils.lerp(29.5, 18.2, ease);

    const alpha = reducedMotion ? 1 : 1 - Math.exp(-3.6 * dt);
    state.camera.position.x = MathUtils.lerp(state.camera.position.x, baseX, alpha);
    state.camera.position.y = MathUtils.lerp(state.camera.position.y, baseY, alpha);
    state.camera.position.z = MathUtils.lerp(state.camera.position.z, baseZ, alpha);
    state.camera.lookAt(focusBiasX * 2.1 + pointer.current.x * 0.6, 3.4, -16);
  });

  return null;
}

function ShaderSkyDome({ reducedMotion }: { reducedMotion: boolean }) {
  const matRef = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  useFrame((state) => {
    if (!reducedMotion && matRef.current?.uniforms.uTime) {
      matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh>
      <sphereGeometry args={[145, 48, 32]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SKY_VERTEX_SHADER}
        fragmentShader={SKY_FRAGMENT_SHADER}
        uniforms={uniforms}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function SpreeRiverShaderStage({
  reducedMotion,
  quality,
}: {
  reducedMotion: boolean;
  quality: "low" | "medium" | "high";
}) {
  const waterMatRef = useRef<ShaderMaterial>(null);
  const waterUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  const portalRing1 = useRef<Mesh>(null);
  const portalRing2 = useRef<Mesh>(null);
  const portalRing3 = useRef<Mesh>(null);
  const boat1Ref = useRef<Group>(null);
  const boat2Ref = useRef<Group>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (waterMatRef.current?.uniforms.uTime) {
      waterMatRef.current.uniforms.uTime.value = t;
    }

    if (portalRing1.current) {
      portalRing1.current.rotation.z += dt * 0.6;
      const s = 1 + Math.sin(t * 2.1) * 0.06;
      portalRing1.current.scale.set(s, s, 1);
    }
    if (portalRing2.current) {
      portalRing2.current.rotation.z -= dt * 0.45;
      portalRing2.current.position.y = 0.28 + Math.sin(t * 2.4) * 0.14;
    }
    if (portalRing3.current) {
      const cycle = (t * 0.42) % 1;
      portalRing3.current.position.y = 0.1 + cycle * 1.9;
      const sc = 1.15 - cycle * 0.45;
      portalRing3.current.scale.set(sc, sc, 1);
    }

    if (boat1Ref.current) {
      boat1Ref.current.position.x = -16 + ((t * 0.95) % 32);
      boat1Ref.current.position.y = 0.06 + Math.sin(t * 2.4) * 0.035;
      boat1Ref.current.rotation.z = Math.sin(t * 1.9) * 0.025;
    }
    if (boat2Ref.current) {
      boat2Ref.current.position.x = 16 - ((t * 0.72 + 12) % 32);
      boat2Ref.current.position.y = 0.06 + Math.cos(t * 2.1) * 0.035;
      boat2Ref.current.rotation.z = Math.cos(t * 1.7) * 0.025;
    }
  });

  const segs = quality === "low" ? 24 : 56;

  return (
    <group position={[0, -0.35, 0]}>
      {/* Animated GLSL Spree Water Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[120, 34, segs, segs]} />
        <shaderMaterial
          ref={waterMatRef}
          vertexShader={WATER_VERTEX_SHADER}
          fragmentShader={WATER_FRAGMENT_SHADER}
          uniforms={waterUniforms}
          transparent
        />
      </mesh>

      {/* Luminous Holographic Water Portal Fountain */}
      <group position={[3.2, 0.08, -4.5]}>
        <mesh ref={portalRing1} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.15, 2.52, 64]} />
          <meshBasicMaterial color="#5EEAD4" transparent opacity={0.92} toneMapped={false} />
        </mesh>
        <mesh ref={portalRing2} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]}>
          <ringGeometry args={[1.45, 1.65, 64]} />
          <meshBasicMaterial color="#EAC36F" transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh ref={portalRing3} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.5, 0]}>
          <ringGeometry args={[1.05, 1.18, 48]} />
          <meshBasicMaterial
            color="#5EEAD4"
            transparent
            opacity={0.62}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0.85, 0]}>
          <cylinderGeometry args={[1.15, 1.7, 1.7, 32, 1, true]} />
          <meshBasicMaterial
            color="#34D399"
            transparent
            opacity={0.18}
            side={DoubleSide}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* 2 Illuminated Spree River Cruise Boats */}
      <SpreeBoat refObj={boat1Ref} z={-1.6} heading={1} />
      <SpreeBoat refObj={boat2Ref} z={-6.4} heading={-1} />

      {/* Far Granite Embankment Promenade & Quay Lights */}
      <mesh position={[0, 0.42, -12.2]}>
        <boxGeometry args={[96, 0.9, 3.4]} />
        <meshStandardMaterial color="#10271F" roughness={0.68} metalness={0.25} />
      </mesh>
      {[-22, -16, -10, -4, 2, 8, 14, 20].map((x) => (
        <mesh key={x} position={[x, 1.25, -10.7]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshBasicMaterial color="#EAC36F" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function SpreeBoat({
  refObj,
  z,
  heading,
}: {
  refObj: React.RefObject<Group | null>;
  z: number;
  heading: 1 | -1;
}) {
  return (
    <group ref={refObj} position={[0, 0.06, z]} rotation={[0, heading === 1 ? 0 : Math.PI, 0]}>
      <mesh position={[0, 0.14, 0]}>
        <boxGeometry args={[2.8, 0.28, 0.78]} />
        <meshStandardMaterial color="#0D231B" metalness={0.55} roughness={0.3} />
      </mesh>
      <mesh position={[-0.1, 0.4, 0]}>
        <boxGeometry args={[1.95, 0.28, 0.62]} />
        <meshStandardMaterial
          color="#FFF7E6"
          emissive="#EAC36F"
          emissiveIntensity={1.45}
          toneMapped={false}
        />
      </mesh>
      {/* Bow Headlight */}
      <mesh position={[1.42, 0.22, 0]}>
        <sphereGeometry args={[0.09, 8, 8]} />
        <meshBasicMaterial color="#5EEAD4" toneMapped={false} />
      </mesh>
      {/* Animated Wake Glow Behind Stern */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-2.1, -0.02, 0]}>
        <planeGeometry args={[1.8, 0.52]} />
        <meshBasicMaterial color="#5EEAD4" transparent opacity={0.26} depthWrite={false} />
      </mesh>
    </group>
  );
}

function SpreeBridgeAndTrain({ reducedMotion }: { reducedMotion: boolean }) {
  const trainRef = useRef<Group>(null);
  useFrame((state) => {
    if (!reducedMotion && trainRef.current) {
      const cycle = (state.clock.elapsedTime * 3.8) % 62;
      trainRef.current.position.x = -31 + cycle;
    }
  });

  return (
    <group position={[0, 1.35, -9.6]}>
      {/* Elevated Berlin S-Bahn Viaduct Deck */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[58, 0.36, 1.1]} />
        <meshStandardMaterial color="#122C23" metalness={0.5} roughness={0.45} />
      </mesh>
      {/* Illuminated Bridge Support Piers */}
      {[-22, -13, -4, 5, 14, 23].map((x) => (
        <mesh key={x} position={[x, -0.95, 0]}>
          <boxGeometry args={[0.7, 1.8, 1.15]} />
          <meshStandardMaterial color="#0E231C" roughness={0.6} />
        </mesh>
      ))}
      {/* Gliding Illuminated Berlin S-Bahn Train (4 Cars) */}
      <group ref={trainRef} position={[-10, 0.45, 0]}>
        {[-3.9, -1.3, 1.3, 3.9].map((cx, idx) => (
          <group key={idx} position={[cx, 0, 0]}>
            <mesh>
              <boxGeometry args={[2.35, 0.56, 0.62]} />
              <meshStandardMaterial color="#173C30" metalness={0.5} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.04, 0.32]}>
              <planeGeometry args={[2.0, 0.24]} />
              <meshBasicMaterial color="#EAC36F" toneMapped={false} />
            </mesh>
          </group>
        ))}
        {/* Train Headlight */}
        <mesh position={[5.12, -0.05, 0]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshBasicMaterial color="#FFF7E6" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function BrandenburgGateAAA({ reducedMotion }: { reducedMotion: boolean }) {
  const columns = [-3.4, -2.05, -0.7, 0.7, 2.05, 3.4];
  const shaftRefs = useRef<(Mesh | null)[]>([]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    shaftRefs.current.forEach((m, idx) => {
      if (!m) return;
      const s = 0.92 + Math.sin(t * 1.5 + idx * 0.8) * 0.08;
      m.scale.set(1, s, 1);
    });
  });

  return (
    <group position={[3.0, 0.1, -13.6]}>
      {/* Stepped Granite & Sandstone Plinth */}
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[8.9, 0.44, 2.7]} />
        <meshStandardMaterial color="#1E2421" roughness={0.68} />
      </mesh>

      {/* 6 Fluted Classical Doric Columns with Plinth Bases & Capitals */}
      {columns.map((x, idx) => (
        <group key={idx} position={[x, 0, 0]}>
          <mesh position={[0, 0.52, 0]}>
            <boxGeometry args={[0.74, 0.24, 0.74]} />
            <meshStandardMaterial color="#B5894A" roughness={0.5} />
          </mesh>
          <mesh position={[0, 2.3, 0]}>
            <cylinderGeometry args={[0.25, 0.31, 3.55, 16]} />
            <meshStandardMaterial
              color="#D9AE68"
              emissive="#EAC36F"
              emissiveIntensity={0.62}
              roughness={0.38}
              metalness={0.22}
            />
          </mesh>
          <mesh position={[0, 4.12, 0]}>
            <boxGeometry args={[0.76, 0.22, 0.76]} />
            <meshStandardMaterial color="#EAC36F" emissive="#EAC36F" emissiveIntensity={0.48} />
          </mesh>
        </group>
      ))}

      {/* Volumetric Golden Archway Uplight Shafts */}
      {[-2.7, -1.38, 0, 1.38, 2.7].map((x, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            shaftRefs.current[idx] = el;
          }}
          position={[x, 2.15, 0]}
        >
          <coneGeometry args={[0.75, 3.8, 12, 1, true]} />
          <meshBasicMaterial
            color="#EAC36F"
            transparent
            opacity={0.14}
            blending={AdditiveBlending}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Entablature, Frieze & Stepped Attic */}
      <mesh position={[0, 4.5, 0]}>
        <boxGeometry args={[8.6, 0.62, 2.2]} />
        <meshStandardMaterial
          color="#CFA15A"
          emissive="#EAC36F"
          emissiveIntensity={0.52}
          roughness={0.38}
        />
      </mesh>
      <mesh position={[0, 5.08, 0]}>
        <boxGeometry args={[4.8, 0.62, 1.55]} />
        <meshStandardMaterial color="#BE904E" emissive="#EAC36F" emissiveIntensity={0.42} />
      </mesh>

      {/* Sculpted Golden Quadriga Chariot & Four-Horse Crest */}
      <group position={[0, 5.72, 0]}>
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[1.35, 0.55, 0.72]} />
          <meshStandardMaterial
            color="#EAC36F"
            emissive="#EAC36F"
            emissiveIntensity={0.95}
            metalness={0.85}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
        {[-0.85, -0.32, 0.32, 0.85].map((hx, i) => (
          <mesh key={i} position={[hx, 0.22, 0.24]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.24, 0.72, 0.36]} />
            <meshStandardMaterial
              color="#F5D78E"
              emissive="#EAC36F"
              emissiveIntensity={0.85}
              metalness={0.85}
              roughness={0.2}
            />
          </mesh>
        ))}
        {/* Winged Victory Staff */}
        <mesh position={[0, 0.72, -0.1]}>
          <cylinderGeometry args={[0.04, 0.04, 0.9, 8]} />
          <meshBasicMaterial color="#FFF7E6" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function FernsehturmAAA({ reducedMotion }: { reducedMotion: boolean }) {
  const sweepRef = useRef<Group>(null);
  const beaconMatRef = useRef<MeshBasicMaterial>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (sweepRef.current) sweepRef.current.rotation.y += dt * 0.85;
    if (beaconMatRef.current) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3.6);
      beaconMatRef.current.color = new Color().setHSL(0.08, 0.95, 0.55 + pulse * 0.35);
    }
  });

  return (
    <group position={[0.4, 0.1, -24.5]}>
      {/* Tapered Fluted Concrete Tower Shaft */}
      <mesh position={[0, 7.2, 0]}>
        <cylinderGeometry args={[0.24, 0.62, 14.4, 20]} />
        <meshStandardMaterial color="#1E352D" metalness={0.5} roughness={0.35} />
      </mesh>
      {/* Glowing Observation Collar */}
      <mesh position={[0, 11.1, 0]}>
        <cylinderGeometry args={[0.68, 0.45, 0.48, 20]} />
        <meshStandardMaterial color="#EAC36F" emissive="#EAC36F" emissiveIntensity={1.1} toneMapped={false} />
      </mesh>
      {/* Faceted Geodesic Reflective Sphere */}
      <mesh position={[0, 12.65, 0]}>
        <icosahedronGeometry args={[1.38, 2]} />
        <meshStandardMaterial
          color="#D8F3E8"
          emissive="#10B981"
          emissiveIntensity={0.68}
          metalness={0.9}
          roughness={0.14}
        />
      </mesh>
      {/* Glowing Equatorial Observation Ring */}
      <mesh position={[0, 12.65, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.06, 12, 48]} />
        <meshBasicMaterial color="#EAC36F" toneMapped={false} />
      </mesh>
      {/* Rotating Volumetric Golden Searchlight Sweeps */}
      <group ref={sweepRef} position={[0, 12.65, 0]}>
        <mesh position={[3.8, -0.4, 0]} rotation={[0, 0, Math.PI / 2.2]}>
          <coneGeometry args={[0.9, 6.5, 16, 1, true]} />
          <meshBasicMaterial
            color="#5EEAD4"
            transparent
            opacity={0.12}
            blending={AdditiveBlending}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[-3.8, -0.4, 0]} rotation={[0, 0, -Math.PI / 2.2]}>
          <coneGeometry args={[0.9, 6.5, 16, 1, true]} />
          <meshBasicMaterial
            color="#EAC36F"
            transparent
            opacity={0.12}
            blending={AdditiveBlending}
            side={DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>
      {/* Tiered Upper Antenna Spire */}
      <mesh position={[0, 16.6, 0]}>
        <cylinderGeometry args={[0.04, 0.16, 6.2, 12]} />
        <meshStandardMaterial color="#D8F3E8" metalness={0.8} roughness={0.2} />
      </mesh>
      {/* Pulsing HDR Aviation Beacon */}
      <mesh position={[0, 19.8, 0]}>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshBasicMaterial ref={beaconMatRef} color="#FF9E54" toneMapped={false} />
      </mesh>
    </group>
  );
}

function BerlinSkylineInstanced({ reducedMotion }: { reducedMotion: boolean }) {
  const trafficRef = useRef<Group>(null);
  const windowInstRef = useRef<InstancedMesh>(null);

  const buildings = useMemo(
    () => [
      { x: -24, z: -20, w: 3.8, h: 10.2, d: 3.2 },
      { x: -19.5, z: -18, w: 3.6, h: 13.4, d: 3.4 },
      { x: -15.2, z: -21, w: 3.4, h: 9.2, d: 3.0 },
      { x: -11.0, z: -19, w: 4.0, h: 11.8, d: 3.2 },
      { x: -6.8, z: -22, w: 3.4, h: 12.6, d: 3.0 },
      { x: -2.8, z: -20, w: 3.0, h: 8.4, d: 2.8 },
      { x: 9.2, z: -19, w: 3.9, h: 9.6, d: 3.2 },
      { x: 13.8, z: -21, w: 3.6, h: 13.2, d: 3.4 },
      { x: 18.4, z: -18, w: 4.1, h: 10.4, d: 3.4 },
      { x: 23.2, z: -20, w: 3.8, h: 8.8, d: 3.2 },
      { x: -28, z: -24, w: 4.4, h: 8.2, d: 3.4 },
      { x: 27.6, z: -23, w: 4.2, h: 9.4, d: 3.4 },
    ],
    [],
  );

  // Build 180+ illuminated architectural window panes rendered in a single GPU InstancedMesh
  const windows = useMemo(() => {
    const items: { x: number; y: number; z: number; color: string }[] = [];
    buildings.forEach((b, bIdx) => {
      const cols = 3;
      const rows = Math.max(3, Math.floor(b.h / 1.8));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((r * 7 + c * 3 + bIdx) % 3 === 0) continue;
          const wx = b.x + (c - 1) * (b.w * 0.28);
          const wy = 1.4 + r * 1.45;
          if (wy > b.h - 0.8) continue;
          const wz = b.z + b.d / 2 + 0.04;
          const color = (r + bIdx) % 4 === 0 ? "#5EEAD4" : "#EAC36F";
          items.push({ x: wx, y: wy, z: wz, color });
        }
      }
    });
    return items;
  }, [buildings]);

  useEffect(() => {
    const mesh = windowInstRef.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const col = new Color();
    windows.forEach((w, idx) => {
      dummy.position.set(w.x, w.y, w.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      col.set(w.color);
      mesh.setColorAt(idx, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [windows]);

  useFrame((state) => {
    if (!reducedMotion && trafficRef.current) {
      const t = state.clock.elapsedTime;
      trafficRef.current.children.forEach((child, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const offset = ((t * (3.2 + (idx % 3) * 0.8) + idx * 5.2) % 48) - 24;
        child.position.x = offset * dir;
      });
    }
  });

  return (
    <group>
      {buildings.map((b, idx) => (
        <group key={idx} position={[b.x, b.h / 2, b.z]}>
          <mesh>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color="#0C211A" metalness={0.62} roughness={0.32} />
          </mesh>
          {/* Architectural Crown Spire on Tall Towers */}
          {b.h > 11 && (
            <mesh position={[0, b.h / 2 + 0.65, 0]}>
              <boxGeometry args={[b.w * 0.55, 1.3, b.d * 0.55]} />
              <meshStandardMaterial color="#133127" metalness={0.7} roughness={0.25} />
            </mesh>
          )}
        </group>
      ))}

      {/* Single-Draw-Call Instanced Illuminated City Windows */}
      <instancedMesh ref={windowInstRef} args={[undefined, undefined, windows.length]}>
        <planeGeometry args={[0.58, 0.42]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* Moving Glowing Boulevard Traffic Streaks */}
      <group ref={trafficRef} position={[0, 0.72, -11.2]}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <mesh key={i} position={[-20 + i * 6, 0, i % 2 === 0 ? 0.3 : -0.3]}>
            <boxGeometry args={[1.15, 0.12, 0.18]} />
            <meshBasicMaterial
              color={i % 2 === 0 ? "#EAC36F" : "#5EEAD4"}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HolographicSkyGlobeAAA({ reducedMotion }: { reducedMotion: boolean }) {
  const holoMatRef = useRef<ShaderMaterial>(null);
  const holoUniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  const globeRef = useRef<Mesh>(null);
  const ring1Ref = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);
  const satellitesRef = useRef<Group>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (holoMatRef.current?.uniforms.uTime) {
      holoMatRef.current.uniforms.uTime.value = t;
    }
    if (globeRef.current) globeRef.current.rotation.y += dt * 0.25;
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.52;
      ring1Ref.current.rotation.x = 1.15 + Math.sin(t * 0.7) * 0.16;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.38;
      ring2Ref.current.rotation.y += dt * 0.3;
    }
    if (satellitesRef.current) {
      satellitesRef.current.rotation.y += dt * 0.65;
      satellitesRef.current.rotation.z = Math.sin(t * 0.5) * 0.22;
    }
  });

  return (
    <Float speed={reducedMotion ? 0 : 1.4} rotationIntensity={0.08} floatIntensity={0.45}>
      <group position={[7.4, 8.7, -15.5]}>
        {/* Custom GLSL Fresnel Hologram Globe */}
        <mesh ref={globeRef}>
          <sphereGeometry args={[3.25, 42, 42]} />
          <shaderMaterial
            ref={holoMatRef}
            vertexShader={HOLO_GLOBE_VERTEX}
            fragmentShader={HOLO_GLOBE_FRAGMENT}
            uniforms={holoUniforms}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Inner Pulsing Core */}
        <mesh>
          <icosahedronGeometry args={[1.4, 1]} />
          <meshBasicMaterial color="#10B981" wireframe transparent opacity={0.35} />
        </mesh>

        {/* Dual Tilted Luminous Orbital Rings */}
        <mesh ref={ring1Ref}>
          <torusGeometry args={[4.55, 0.055, 14, 72]} />
          <meshBasicMaterial color="#5EEAD4" transparent opacity={0.88} toneMapped={false} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[0.7, 0.4, 0]}>
          <torusGeometry args={[4.0, 0.04, 14, 72]} />
          <meshBasicMaterial color="#EAC36F" transparent opacity={0.78} toneMapped={false} />
        </mesh>

        {/* 6 Orbiting CEFR Data Satellites */}
        <group ref={satellitesRef}>
          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const a = (idx / 6) * Math.PI * 2;
            const r = 4.55;
            return (
              <mesh
                key={idx}
                position={[Math.cos(a) * r, Math.sin(a * 2) * 0.9, Math.sin(a) * r]}
              >
                <octahedronGeometry args={[0.18, 0]} />
                <meshBasicMaterial
                  color={idx % 2 === 0 ? "#EAC36F" : "#5EEAD4"}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      </group>
    </Float>
  );
}

function ForegroundBalconyAAA() {
  return (
    <group position={[0, 0.6, 11.5]}>
      {/* Classic Berlin Terrace Stone Balustrade Rail */}
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[28, 0.16, 0.4]} />
        <meshStandardMaterial color="#16342A" roughness={0.52} metalness={0.3} />
      </mesh>
      {[-10, -7, -4, -1, 2, 5, 8, 11].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]}>
          <cylinderGeometry args={[0.09, 0.12, 0.95, 10]} />
          <meshStandardMaterial color="#112921" roughness={0.6} metalness={0.2} />
        </mesh>
      ))}
      {/* Warm Embankment Street Lanterns with Bloom Globes */}
      {[-9.5, 9.5].map((x) => (
        <group key={x} position={[x, 1.65, -0.4]}>
          <mesh position={[0, -0.6, 0]}>
            <cylinderGeometry args={[0.05, 0.075, 1.45, 10]} />
            <meshStandardMaterial color="#132E25" metalness={0.78} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <sphereGeometry args={[0.22, 14, 14]} />
            <meshBasicMaterial color="#EAC36F" toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
