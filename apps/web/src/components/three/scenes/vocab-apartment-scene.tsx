"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";

import { SceneCanvas } from "@/components/three/scene-canvas";
import type { SceneProps } from "@/components/three/scene-host";
import { CameraController } from "@/components/universe/camera-controller";
import { EnvironmentManager, type ApartmentVocabObject } from "@/lib/universe";

export interface VocabApartmentSceneProps {
  objects: readonly ApartmentVocabObject[];
  selectedId: string;
  onSelectObject: (obj: ApartmentVocabObject) => void;
}

/**
 * 3D Vocabulary Apartment & Environment Room:
 * Renders sculpted interactive 3D German objects (Der Tisch, Der Stuhl, Die Lampe,
 * Das Fenster, Die Tür, Das Bett, Das Buch, plus Food/Transport/Shopping/Education/Healthcare
 * items) inside a Midnight-Graphite architectural studio. Clicking any object focuses the
 * camera and displays its holographic German vocabulary card.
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
}: SceneProps & VocabApartmentSceneProps) {
  const sky = EnvironmentManager.skyForRealm("vocab-apartment");
  const selected = objects.find((o) => o.id === selectedId) ?? objects[0];

  const target: [number, number, number] = selected
    ? [selected.position[0] * 0.55, Math.max(0.8, selected.position[1]), selected.position[2] * 0.55]
    : [0, 1, 0];

  return (
    <div className="relative size-full touch-none select-none">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={!reducedMotion}
        cinematic
        exposure={1.12}
        camera={{ fov: 46, near: 0.1, far: 100, position: [0, 5.4, 8.6] }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={[sky.bg]} />
        <fog attach="fog" args={[sky.fog, 14, 42]} />
        <ambientLight intensity={0.55} color="#E2E8F0" />
        <directionalLight position={[6, 12, 8]} intensity={1.5} color="#F4D6A0" />
        <pointLight position={[-5, 6, 4]} intensity={1.2} color="#3B82F6" distance={22} />
        {selected && (
          <pointLight
            position={[selected.position[0], selected.position[1] + 2.4, selected.position[2]]}
            intensity={2.4}
            color="#38BDF8"
            distance={12}
          />
        )}

        {/* Architectural Apartment Floor & Open Cutaway Walls */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <planeGeometry args={[10, 8]} />
          <meshStandardMaterial color="#181F2C" roughness={0.68} metalness={0.2} />
        </mesh>
        {/* Back wall */}
        <mesh position={[0, 1.8, -3.1]}>
          <boxGeometry args={[10, 3.6, 0.2]} />
          <meshStandardMaterial color="#121722" roughness={0.82} />
        </mesh>
        {/* Left wall */}
        <mesh position={[-3.7, 1.8, 0]}>
          <boxGeometry args={[0.2, 3.6, 6.4]} />
          <meshStandardMaterial color="#101520" roughness={0.85} />
        </mesh>
        {/* Floor perimeter electric accent strip */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
          <ringGeometry args={[4.4, 4.5, 4]} />
          <meshBasicMaterial color="#38BDF8" transparent opacity={0.28} />
        </mesh>

        {/* Interactive Sculpted 3D Vocabulary Objects */}
        {objects.map((obj) => (
          <VocabObjectMesh
            key={obj.id}
            obj={obj}
            selected={obj.id === selectedId}
            reducedMotion={reducedMotion}
            onSelect={() => onSelectObject(obj)}
          />
        ))}

        <CameraController
          target={target}
          distance={8.6}
          polar={1.12}
          autoOrbitSpeed={reducedMotion ? 0 : 0.05}
          reducedMotion={reducedMotion}
          minDistance={5}
          maxDistance={15}
        />
      </SceneCanvas>
    </div>
  );
}

function VocabObjectMesh({
  obj,
  selected,
  reducedMotion,
  onSelect,
}: {
  obj: ApartmentVocabObject;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: () => void;
}) {
  const haloRef = useRef<Mesh>(null);
  useFrame((state) => {
    if (!reducedMotion && haloRef.current) {
      haloRef.current.rotation.z = state.clock.elapsedTime * 1.1;
    }
  });

  const articleColor =
    obj.article === "der" ? "#38BDF8" : obj.article === "die" ? "#A78BFA" : "#D7B56D";

  return (
    <group
      position={obj.position}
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
      {/* Sculpted Geometry by Object Shape */}
      {obj.shape === "table" ? (
        <group>
          <mesh position={[0, 0.38, 0]}>
            <boxGeometry args={[2.1, 0.12, 1.25]} />
            <meshStandardMaterial color={obj.color} roughness={0.42} metalness={0.18} />
          </mesh>
          {[
            [-0.92, -0.04, -0.5],
            [0.92, -0.04, -0.5],
            [-0.92, -0.04, 0.5],
            [0.92, -0.04, 0.5],
          ].map((leg, idx) => (
            <mesh key={idx} position={leg as [number, number, number]}>
              <cylinderGeometry args={[0.05, 0.05, 0.82, 10]} />
              <meshStandardMaterial color="#1E2433" metalness={0.7} roughness={0.28} />
            </mesh>
          ))}
        </group>
      ) : obj.shape === "chair" ? (
        <group>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.68, 0.1, 0.68]} />
            <meshStandardMaterial color={obj.color} roughness={0.5} />
          </mesh>
          <mesh position={[-0.28, 0.42, 0]}>
            <boxGeometry args={[0.1, 0.78, 0.68]} />
            <meshStandardMaterial color={obj.color} roughness={0.5} />
          </mesh>
          <mesh position={[0, -0.26, 0]}>
            <cylinderGeometry args={[0.06, 0.28, 0.48, 12]} />
            <meshStandardMaterial color="#1E2433" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      ) : obj.shape === "lamp" ? (
        <group>
          <mesh position={[0, -0.95, 0]}>
            <cylinderGeometry args={[0.3, 0.34, 0.12, 20]} />
            <meshStandardMaterial color="#1E2433" metalness={0.8} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 1.7, 12]} />
            <meshStandardMaterial color="#D7B56D" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <coneGeometry args={[0.36, 0.52, 20]} />
            <meshStandardMaterial
              color="#D7B56D"
              emissive="#F4D6A0"
              emissiveIntensity={selected ? 1.4 : 0.7}
            />
          </mesh>
        </group>
      ) : obj.shape === "window" ? (
        <group>
          <mesh>
            <boxGeometry args={[2.7, 1.75, 0.14]} />
            <meshStandardMaterial color="#1E2433" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <planeGeometry args={[2.4, 1.45]} />
            <meshStandardMaterial
              color="#38BDF8"
              emissive="#38BDF8"
              emissiveIntensity={selected ? 0.85 : 0.38}
            />
          </mesh>
        </group>
      ) : obj.shape === "door" ? (
        <group>
          <mesh>
            <boxGeometry args={[0.18, 2.5, 1.2]} />
            <meshStandardMaterial color={obj.color} roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[0.14, -0.05, 0.42]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshStandardMaterial color="#D7B56D" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      ) : (
        <mesh>
          <boxGeometry args={obj.size} />
          <meshStandardMaterial
            color={obj.color}
            emissive={selected ? articleColor : "#000000"}
            emissiveIntensity={selected ? 0.35 : 0}
            roughness={0.42}
            metalness={0.28}
          />
        </mesh>
      )}

      {/* Gender-Coded Holographic Ring (der = cyan, die = violet, das = gold) */}
      <mesh
        ref={haloRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -obj.position[1] + 0.04, 0]}
      >
        <ringGeometry args={[0.58, 0.72, 24]} />
        <meshBasicMaterial
          color={articleColor}
          transparent
          opacity={selected ? 0.95 : 0.3}
        />
      </mesh>
    </group>
  );
}
