"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Color, MathUtils, type Group, type Mesh, type MeshBasicMaterial } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";

export interface BerlinPanoramaSceneProps {
  /** Subtle focal shift when hovering one of the 6 floating destinations (-1..1). */
  focusBiasX?: number;
}

/**
 * Cinematic 3D Berlin Sunset-to-Night Panorama (`#080F20` Midnight Navy → Twilight Violet →
 * Golden Horizon `#EAC36F`) engineered as the live 3D Home Universe backdrop:
 * - Sculpted 3D Brandenburger Tor (columns, entablature, Quadriga crest, golden archway illumination)
 * - Sculpted 3D Berliner Fernsehturm (shaft, glowing metallic observation sphere, pulsing beacon)
 * - Animated Spree River with shimmering reflections, circular holographic water fountain & river boat
 * - Illuminated Berlin skyline towers, drifting twilight clouds & moving boulevard traffic lights
 * - Floating holographic 3D Learning Globe in the upper-right sky with rotating cyan/gold orbits
 * - Smooth damped mouse-parallax camera glide (instant static frame under `reducedMotion`)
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
        exposure={1.15}
        camera={{ fov: 46, near: 0.1, far: 220, position: [0, 4.2, 18.5] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={["#0A1C16"]} />
        <fog attach="fog" args={["#122D24", 28, 115]} />

        {/* Atmospheric Sunset-to-Emerald-Night Lighting */}
        <ambientLight intensity={0.5} color="#A7D4C3" />
        <directionalLight position={[-12, 14, -26]} intensity={2.2} color="#F7B955" />
        <directionalLight position={[14, 18, 12]} intensity={0.95} color="#10B981" />
        <pointLight position={[2.8, 3.8, -11.5]} intensity={3.2} color="#EAC36F" distance={26} />
        <pointLight position={[7.5, 9.5, -14]} intensity={2.4} color="#5EEAD4" distance={28} />

        {/* Sunset Horizon Glow & Midnight Sky Dome */}
        <SunsetSkyBackdrop reducedMotion={reducedMotion} />

        {/* Shimmering Spree River + Holographic Water Fountain + Cruise Boat */}
        <SpreeRiverStage reducedMotion={reducedMotion} quality={quality} />

        {/* Iconic Berlin Landmarks: Brandenburger Tor + Fernsehturm + Skyline */}
        <BrandenburgGate3D />
        <Fernsehturm3D reducedMotion={reducedMotion} />
        <BerlinSkyline reducedMotion={reducedMotion} />

        {/* Floating Holographic Sky Learning Globe (Upper Right) */}
        <HolographicSkyGlobe reducedMotion={reducedMotion} />

        {/* Foreground Stone Balcony Balustrade & Embankment Lanterns */}
        <ForegroundBalcony />

        {/* Animated Twilight Clouds & Starfield */}
        <TwilightAtmosphere
          count={quality === "low" ? 45 : 95}
          reducedMotion={reducedMotion}
        />

        {/* Smooth Damped Parallax Camera Rig */}
        <PanoramaCameraRig reducedMotion={reducedMotion} focusBiasX={focusBiasX} />
      </SceneCanvas>
    </div>
  );
}

function PanoramaCameraRig({
  reducedMotion,
  focusBiasX,
}: {
  reducedMotion: boolean;
  focusBiasX: number;
}) {
  const pointer = useRef({ x: 0, y: 0 });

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
    const targetX = reducedMotion
      ? 0
      : pointer.current.x * 1.15 + focusBiasX * 1.4 + Math.sin(t * 0.22) * 0.35;
    const targetY = reducedMotion
      ? 4.2
      : 4.2 - pointer.current.y * 0.42 + Math.cos(t * 0.18) * 0.14;

    const alpha = reducedMotion ? 1 : 1 - Math.exp(-3.2 * dt);
    state.camera.position.x = MathUtils.lerp(state.camera.position.x, targetX, alpha);
    state.camera.position.y = MathUtils.lerp(state.camera.position.y, targetY, alpha);
    state.camera.position.z = MathUtils.lerp(state.camera.position.z, 18.5, alpha);
    state.camera.lookAt(focusBiasX * 1.8, 3.2, -16);
  });

  return null;
}

function SunsetSkyBackdrop({ reducedMotion }: { reducedMotion: boolean }) {
  const sunRef = useRef<Mesh>(null);
  useFrame((state) => {
    if (!reducedMotion && sunRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 0.7) * 0.03;
      sunRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[0, 0, -68]}>
      {/* Deep Forest Emerald Upper Sky */}
      <mesh position={[0, 26, -2]}>
        <planeGeometry args={[200, 64]} />
        <meshBasicMaterial color="#0A1C16" />
      </mesh>
      {/* Rich Emerald Dusk Band */}
      <mesh position={[0, 12, -1]}>
        <planeGeometry args={[200, 26]} />
        <meshBasicMaterial color="#153B2E" transparent opacity={0.86} />
      </mesh>
      {/* Warm Golden Sunset Horizon Band */}
      <mesh position={[0, 2.5, 0]}>
        <planeGeometry args={[200, 14]} />
        <meshBasicMaterial color="#C26A3A" transparent opacity={0.72} />
      </mesh>
      <mesh position={[-3, 1.4, 0.5]}>
        <planeGeometry args={[120, 7.5]} />
        <meshBasicMaterial color="#EAC36F" transparent opacity={0.48} />
      </mesh>
      {/* Glowing Sunset Orb Behind the Skyline */}
      <mesh ref={sunRef} position={[-4.5, 3.2, 1]}>
        <circleGeometry args={[10.5, 48]} />
        <meshBasicMaterial color="#F7C26B" transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

function SpreeRiverStage({
  reducedMotion,
  quality,
}: {
  reducedMotion: boolean;
  quality: "low" | "medium" | "high";
}) {
  const ring1Ref = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);
  const boatRef = useRef<Group>(null);
  const shimmerRefs = useRef<(Mesh | null)[]>([]);

  const shimmers = useMemo(() => {
    const count = quality === "low" ? 18 : 34;
    return Array.from({ length: count }, (_, i) => ({
      x: ((i * 37) % 44) - 22,
      z: -10 + ((i * 19) % 21),
      w: 0.7 + (i % 4) * 0.45,
      color: i % 3 === 0 ? "#EAC36F" : i % 3 === 1 ? "#5EEAD4" : "#34D399",
      phase: i * 0.65,
    }));
  }, [quality]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.5;
      const s = 1 + Math.sin(t * 1.9) * 0.06;
      ring1Ref.current.scale.set(s, s, 1);
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.35;
    }
    if (boatRef.current) {
      boatRef.current.position.x = -12 + ((t * 0.65) % 24);
      boatRef.current.position.y = 0.08 + Math.sin(t * 2.2) * 0.03;
    }
    shimmerRefs.current.forEach((m, idx) => {
      if (!m) return;
      const item = shimmers[idx];
      if (!item) return;
      m.scale.x = 0.8 + Math.sin(t * 2.1 + item.phase) * 0.35;
    });
  });

  return (
    <group position={[0, -0.35, 0]}>
      {/* Dark Reflective Emerald Spree Water Surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[120, 32]} />
        <meshStandardMaterial color="#091C16" metalness={0.82} roughness={0.18} />
      </mesh>

      {/* Golden & Cyan Shimmering Reflection Ripples */}
      {shimmers.map((s, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            shimmerRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[s.x, 0.02, s.z]}
        >
          <planeGeometry args={[s.w, 0.14]} />
          <meshBasicMaterial color={s.color} transparent opacity={0.42} />
        </mesh>
      ))}

      {/* Holographic Circular Water Portal Fountain (Center Right) */}
      <group position={[3.2, 0.06, -4.5]}>
        <mesh ref={ring1Ref} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.1, 2.45, 48]} />
          <meshBasicMaterial color="#5EEAD4" transparent opacity={0.85} />
        </mesh>
        <mesh ref={ring2Ref} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[1.35, 1.55, 48]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.72} />
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[1.25, 1.5, 0.9, 28, 1, true]} />
          <meshBasicMaterial color="#34D399" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      </group>

      {/* Illuminated Spree River Cruise Boat */}
      <group ref={boatRef} position={[-6, 0.08, -1.8]}>
        <mesh position={[0, 0.15, 0]}>
          <boxGeometry args={[2.6, 0.28, 0.72]} />
          <meshStandardMaterial color="#132E25" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <boxGeometry args={[1.7, 0.24, 0.56]} />
          <meshStandardMaterial color="#F5F7F2" emissive="#EAC36F" emissiveIntensity={0.9} />
        </mesh>
      </group>

      {/* Far Stone Embankment Quay */}
      <mesh position={[0, 0.4, -12.2]}>
        <boxGeometry args={[90, 0.85, 3.2]} />
        <meshStandardMaterial color="#132E25" roughness={0.75} metalness={0.2} />
      </mesh>
    </group>
  );
}

function BrandenburgGate3D() {
  const columns = [-3.3, -2.0, -0.7, 0.7, 2.0, 3.3];
  return (
    <group position={[3.0, 0.05, -13.5]}>
      {/* Warm Sandstone Base */}
      <mesh position={[0, 0.22, 0]}>
        <boxGeometry args={[8.4, 0.44, 2.4]} />
        <meshStandardMaterial color="#2A2420" roughness={0.7} />
      </mesh>

      {/* 6 Iconic Illuminated Doric Columns */}
      {columns.map((x, idx) => (
        <mesh key={idx} position={[x, 2.15, 0]}>
          <cylinderGeometry args={[0.26, 0.3, 3.5, 12]} />
          <meshStandardMaterial
            color="#D4A662"
            emissive="#EAC36F"
            emissiveIntensity={0.48}
            roughness={0.45}
          />
        </mesh>
      ))}

      {/* Entablature & Attic Pediment */}
      <mesh position={[0, 4.15, 0]}>
        <boxGeometry args={[8.1, 0.65, 2.0]} />
        <meshStandardMaterial
          color="#C89B58"
          emissive="#EAC36F"
          emissiveIntensity={0.42}
          roughness={0.42}
        />
      </mesh>
      <mesh position={[0, 4.75, 0]}>
        <boxGeometry args={[4.4, 0.6, 1.4]} />
        <meshStandardMaterial color="#B5894A" emissive="#EAC36F" emissiveIntensity={0.35} />
      </mesh>

      {/* Quadriga Sculpture Silhouette Crown */}
      <mesh position={[0, 5.45, 0]}>
        <boxGeometry args={[2.1, 0.75, 0.75]} />
        <meshStandardMaterial color="#EAC36F" emissive="#EAC36F" emissiveIntensity={0.6} metalness={0.7} roughness={0.25} />
      </mesh>
    </group>
  );
}

function Fernsehturm3D({ reducedMotion }: { reducedMotion: boolean }) {
  const beaconMatRef = useRef<MeshBasicMaterial>(null);

  useFrame((state) => {
    if (!reducedMotion && beaconMatRef.current) {
      const pulse = 0.55 + 0.45 * Math.sin(state.clock.elapsedTime * 3.2);
      beaconMatRef.current.color = new Color().setHSL(0.05, 0.95, 0.55 + pulse * 0.25);
    }
  });

  return (
    <group position={[0.4, 0.1, -24]}>
      {/* Tapered Concrete Shaft */}
      <mesh position={[0, 7.2, 0]}>
        <cylinderGeometry args={[0.22, 0.55, 14.4, 16]} />
        <meshStandardMaterial color="#27324A" metalness={0.45} roughness={0.4} />
      </mesh>
      {/* Metallic Illuminated Observation Sphere */}
      <mesh position={[0, 12.6, 0]}>
        <sphereGeometry args={[1.25, 24, 24]} />
        <meshStandardMaterial
          color="#D8F3E8"
          emissive="#10B981"
          emissiveIntensity={0.55}
          metalness={0.85}
          roughness={0.18}
        />
      </mesh>
      {/* Glowing Equatorial Ring on Sphere */}
      <mesh position={[0, 12.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.32, 0.05, 10, 32]} />
        <meshBasicMaterial color="#EAC36F" />
      </mesh>
      {/* Upper Antenna Spire */}
      <mesh position={[0, 16.5, 0]}>
        <cylinderGeometry args={[0.04, 0.14, 5.8, 10]} />
        <meshStandardMaterial color="#CBD5E1" metalness={0.7} roughness={0.25} />
      </mesh>
      {/* Pulsing Aviation Beacon */}
      <mesh position={[0, 19.55, 0]}>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshBasicMaterial ref={beaconMatRef} color="#FF7B54" />
      </mesh>
    </group>
  );
}

function BerlinSkyline({ reducedMotion }: { reducedMotion: boolean }) {
  const trafficRef = useRef<Group>(null);

  const buildings = useMemo(
    () => [
      { x: -21, z: -18, w: 3.6, h: 9.5, d: 3.2, accent: "#EAC36F" },
      { x: -16.5, z: -20, w: 3.2, h: 12.2, d: 3.0, accent: "#10B981" },
      { x: -12.2, z: -19, w: 3.8, h: 8.6, d: 3.2, accent: "#EAC36F" },
      { x: -7.5, z: -22, w: 3.4, h: 11.4, d: 3.0, accent: "#5EEAD4" },
      { x: -3.2, z: -20, w: 2.8, h: 7.4, d: 2.8, accent: "#EAC36F" },
      { x: 9.8, z: -19, w: 3.8, h: 8.8, d: 3.2, accent: "#EAC36F" },
      { x: 14.5, z: -21, w: 3.5, h: 11.6, d: 3.2, accent: "#10B981" },
      { x: 19.2, z: -18, w: 4.0, h: 9.4, d: 3.4, accent: "#5EEAD4" },
      { x: 24.0, z: -20, w: 3.6, h: 7.8, d: 3.0, accent: "#EAC36F" },
    ],
    [],
  );

  useFrame((state) => {
    if (!reducedMotion && trafficRef.current) {
      const t = state.clock.elapsedTime;
      trafficRef.current.children.forEach((child, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const offset = ((t * (2.6 + (idx % 3) * 0.6) + idx * 5.2) % 44) - 22;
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
            <meshStandardMaterial color="#0F261F" metalness={0.55} roughness={0.38} />
          </mesh>
          {/* Illuminated Architectural Window Strips */}
          {[0.25, 0.5, 0.75].map((ratio, rIdx) => (
            <mesh key={rIdx} position={[0, -b.h / 2 + b.h * ratio, b.d / 2 + 0.03]}>
              <planeGeometry args={[b.w * 0.76, 0.22]} />
              <meshBasicMaterial color={b.accent} transparent opacity={0.72} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Moving Illuminated Boulevard Traffic Lights */}
      <group ref={trafficRef} position={[0, 0.65, -11.4]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[-18 + i * 7, 0, i % 2 === 0 ? 0.25 : -0.25]}>
            <boxGeometry args={[0.75, 0.14, 0.22]} />
            <meshBasicMaterial color={i % 2 === 0 ? "#EAC36F" : "#5EEAD4"} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HolographicSkyGlobe({ reducedMotion }: { reducedMotion: boolean }) {
  const globeRef = useRef<Mesh>(null);
  const wireRef = useRef<Mesh>(null);
  const ring1Ref = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (globeRef.current) globeRef.current.rotation.y += dt * 0.22;
    if (wireRef.current) wireRef.current.rotation.y -= dt * 0.15;
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.4;
      ring1Ref.current.rotation.x = 1.15 + Math.sin(t * 0.6) * 0.12;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.32;
      ring2Ref.current.rotation.y += dt * 0.25;
    }
  });

  return (
    <group position={[7.4, 8.6, -15.5]}>
      <mesh ref={globeRef}>
        <sphereGeometry args={[3.15, 28, 28]} />
        <meshStandardMaterial
          color="#0F5132"
          emissive="#10B981"
          emissiveIntensity={0.68}
          transparent
          opacity={0.42}
          roughness={0.2}
          metalness={0.3}
        />
      </mesh>
      <mesh ref={wireRef}>
        <sphereGeometry args={[3.24, 18, 18]} />
        <meshBasicMaterial color="#5EEAD4" wireframe transparent opacity={0.45} />
      </mesh>
      <mesh ref={ring1Ref}>
        <torusGeometry args={[4.4, 0.055, 12, 64]} />
        <meshBasicMaterial color="#5EEAD4" transparent opacity={0.78} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[0.7, 0.4, 0]}>
        <torusGeometry args={[3.9, 0.04, 12, 64]} />
        <meshBasicMaterial color="#EAC36F" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

function ForegroundBalcony() {
  return (
    <group position={[0, 0.6, 11.5]}>
      {/* Classic European Stone Balustrade Rail */}
      <mesh position={[0, 0.72, 0]}>
        <boxGeometry args={[28, 0.16, 0.38]} />
        <meshStandardMaterial color="#1B2336" roughness={0.6} metalness={0.25} />
      </mesh>
      {[-10, -7, -4, -1, 2, 5, 8, 11].map((x) => (
        <mesh key={x} position={[x, 0.2, 0]}>
          <cylinderGeometry args={[0.09, 0.11, 0.95, 8]} />
          <meshStandardMaterial color="#151C2B" roughness={0.65} />
        </mesh>
      ))}
      {/* Warm Embankment Street Lanterns */}
      {[-9.5, 9.5].map((x) => (
        <group key={x} position={[x, 1.65, -0.4]}>
          <mesh position={[0, -0.6, 0]}>
            <cylinderGeometry args={[0.05, 0.07, 1.4, 8]} />
            <meshStandardMaterial color="#151C2B" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <sphereGeometry args={[0.2, 12, 12]} />
            <meshBasicMaterial color="#EAC36F" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function TwilightAtmosphere({
  count,
  reducedMotion,
}: {
  count: number;
  reducedMotion: boolean;
}) {
  const starsRef = useRef<Group>(null);
  const cloudsRef = useRef<Group>(null);

  const stars = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < count; i++) {
      const x = ((i * 53) % 90) - 45;
      const y = 7 + ((i * 29) % 24);
      const z = -42 - ((i * 17) % 18);
      arr.push([x, y, z]);
    }
    return arr;
  }, [count]);

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (starsRef.current) starsRef.current.rotation.z += dt * 0.008;
    if (cloudsRef.current) {
      cloudsRef.current.position.x = Math.sin(state.clock.elapsedTime * 0.08) * 3.5;
    }
  });

  return (
    <group>
      <group ref={starsRef}>
        {stars.map((pos, idx) => (
          <mesh key={idx} position={pos}>
            <sphereGeometry args={[0.075, 5, 5]} />
            <meshBasicMaterial
              color={idx % 3 === 0 ? "#EAC36F" : idx % 3 === 1 ? "#5EEAD4" : "#F5F7F2"}
              transparent
              opacity={0.7}
            />
          </mesh>
        ))}
      </group>

      {/* Soft Illuminated Sunset-Edge Clouds */}
      <group ref={cloudsRef} position={[0, 12.5, -44]}>
        {[
          { x: -18, y: 1.5, w: 12, h: 1.8, col: "#1A4738" },
          { x: -5, y: 3.2, w: 15, h: 2.0, col: "#254E3E" },
          { x: 11, y: 2.0, w: 14, h: 1.9, col: "#173C30" },
          { x: 22, y: 0.8, w: 11, h: 1.6, col: "#3F4B3B" },
        ].map((c, idx) => (
          <mesh key={idx} position={[c.x, c.y, 0]}>
            <boxGeometry args={[c.w, c.h, 0.4]} />
            <meshBasicMaterial color={c.col} transparent opacity={0.34} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
