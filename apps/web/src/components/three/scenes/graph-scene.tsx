"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  InstancedMesh,
  MathUtils,
  Object3D,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type PerspectiveCamera,
} from "three";

import { cn } from "@/lib/utils";

import { GoldenFireflies } from "../architecture/ambient-fx";
import type { Vec3 } from "../architecture/geometry";
import { archPalette } from "../architecture/palette";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * Interactive 3D German Knowledge Graph Constellation for the GraphRAG AI Tutor.
 * Nodes orbit on concentric CEFR rings (A1 inner -> C1 outer), connected by curved
 * relation filaments with live light pulses illustrating multi-hop GraphRAG retrieval.
 */

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  german_term: string;
  level: string;
  kind: string;
  summary: string;
  score: number;
  hop: number;
}

export interface KnowledgeGraphEdge {
  source: string;
  target: string;
  relation: string;
  note: string;
}

export interface GraphSceneProps {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const LEVEL_RADIUS: Record<string, number> = {
  A1: 2.3,
  A2: 3.6,
  B1: 4.9,
  B2: 6.1,
  C1: 7.2,
};

const KIND_COLOR: Record<string, string> = {
  case: "#D7B56D", // champagne gold
  grammar: "#5F8F7C", // luminous emerald-sage
  syntax: "#E8C99A", // warm sand gold
  verb: "#F7F2E9", // warm ivory
  trap: "#C96A44", // warm terracotta
  vocabulary: "#DCE7DB", // pale sage
};

/** Deterministic 3D orbital layout grouped by CEFR ring so every graph is balanced and readable. */
export function layoutGraphNodes(nodes: KnowledgeGraphNode[]): Map<string, Vec3> {
  const byLevel = new Map<string, KnowledgeGraphNode[]>();
  for (const node of nodes) {
    const list = byLevel.get(node.level) ?? [];
    list.push(node);
    byLevel.set(node.level, list);
  }
  const positions = new Map<string, Vec3>();
  const levelOrder = ["A1", "A2", "B1", "B2", "C1"];
  levelOrder.forEach((lvl, ringIdx) => {
    const bucket = byLevel.get(lvl) ?? [];
    const radius = LEVEL_RADIUS[lvl] ?? 4.5;
    bucket.forEach((node, idx) => {
      const baseAngle = ringIdx * 0.72 + (idx / Math.max(bucket.length, 1)) * Math.PI * 2;
      const yOffset =
        (node.hop === 0 ? 0.65 : -0.2) +
        Math.sin(baseAngle * 2 + ringIdx) * 0.65 +
        (ringIdx - 2) * 0.25;
      positions.set(node.id, [Math.cos(baseAngle) * radius, yOffset, Math.sin(baseAngle) * radius]);
    });
  });
  // Fallback for any unexpected level tag
  for (const node of nodes) {
    if (!positions.has(node.id)) {
      positions.set(node.id, [0, 0.5, 0]);
    }
  }
  return positions;
}

export default function GraphScene({
  quality,
  active,
  reducedMotion,
  onReady,
  onError,
  nodes,
  edges,
  selectedId,
  onSelect,
}: SceneProps & GraphSceneProps) {
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const positions = useMemo(() => layoutGraphNodes(nodes), [nodes]);
  const motion = !reducedMotion;

  return (
    <div className="absolute inset-0">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        camera={{ position: [0, 7.6, 13.8], fov: 46, near: 0.1, far: 120 }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={["#122720"]} />
        <fog attach="fog" args={["#122720", 16, 44]} />
        <ambientLight intensity={0.7} color="#F7F2E9" />
        <pointLight position={[6, 10, 8]} intensity={2.2} color="#FFF1DC" />
        <pointLight position={[-8, -4, -6]} intensity={1.1} color="#5F8F7C" />

        <Constellation
          nodes={nodes}
          edges={edges}
          positions={positions}
          selectedId={selectedId}
          hoveredId={hoveredId}
          motion={motion}
          onHover={setHoveredId}
          onSelect={onSelect}
        />

        <GoldenFireflies
          count={26}
          center={[0, 0.5, 0]}
          spread={[16, 6, 16]}
          size={0.055}
          seed={409}
          motion={motion}
        />

        <GraphCameraRig positions={positions} selectedId={selectedId} motion={motion} />
        <GraphLabelTracker
          nodes={nodes}
          positions={positions}
          elements={labelElements}
          motion={motion}
        />
      </SceneCanvas>

      {/* Interactive German term badges synced to 3D node positions */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {nodes.map((node, index) => {
          const isSelected = node.id === selectedId;
          const isHovered = node.id === hoveredId;
          return (
            <div
              key={node.id}
              ref={(el) => {
                labelElements.current[index] = el;
              }}
              className="absolute top-0 left-0 opacity-0 transition-opacity duration-200"
            >
              <button
                type="button"
                tabIndex={-1}
                onClick={() => onSelect(node.id)}
                className={cn(
                  "pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs shadow-raised transition-colors",
                  isSelected
                    ? "border-stamp bg-stamp font-semibold text-stamp-foreground"
                    : isHovered
                      ? "border-gold/70 bg-sidebar text-sidebar-foreground"
                      : node.hop === 0
                        ? "border-white/20 bg-sidebar/90 text-sidebar-foreground hover:bg-sidebar"
                        : "border-white/10 bg-sidebar/70 text-sidebar-muted-foreground hover:bg-sidebar",
                )}
              >
                <span className="font-heading text-[10px] font-bold tracking-wide opacity-80">
                  {node.level}
                </span>
                <span lang="de" className="max-w-[140px] truncate">
                  {node.german_term}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Constellation({
  nodes,
  edges,
  positions,
  selectedId,
  hoveredId,
  motion,
  onHover,
  onSelect,
}: {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  positions: Map<string, Vec3>;
  selectedId: string | null;
  hoveredId: string | null;
  motion: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  return (
    <group>
      {/* Concentric CEFR orbital rings (A1 -> C1) */}
      {Object.entries(LEVEL_RADIUS).map(([lvl, radius]) => (
        <mesh key={lvl} rotation-x={-Math.PI / 2} position-y={-0.35}>
          <ringGeometry args={[radius - 0.02, radius + 0.02, 72]} />
          <meshBasicMaterial
            color={lvl === "A1" || lvl === "C1" ? archPalette.light : "#5F8F7C"}
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Curved relation filaments + animated GraphRAG signal pulses */}
      <EdgeFilaments edges={edges} positions={positions} selectedId={selectedId} motion={motion} />

      {/* Linguistic nodes */}
      {nodes.map((node, index) => {
        const pos = positions.get(node.id) ?? [0, 0, 0];
        return (
          <GraphNodeOrb
            key={node.id}
            node={node}
            index={index}
            position={pos}
            selected={node.id === selectedId}
            hovered={node.id === hoveredId}
            motion={motion}
            onHover={onHover}
            onSelect={onSelect}
          />
        );
      })}
    </group>
  );
}

function GraphNodeOrb({
  node,
  index,
  position,
  selected,
  hovered,
  motion,
  onHover,
  onSelect,
}: {
  node: KnowledgeGraphNode;
  index: number;
  position: Vec3;
  selected: boolean;
  hovered: boolean;
  motion: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const groupRef = useRef<Group>(null);
  const gyroRef = useRef<Mesh>(null);
  const color = KIND_COLOR[node.kind] ?? archPalette.light;
  const baseRadius = node.hop === 0 ? 0.34 : 0.25;

  useFrame((state) => {
    const t = motion ? state.clock.elapsedTime : 0;
    if (groupRef.current) {
      const bob = motion ? Math.sin(t * 1.15 + index * 0.9) * 0.12 : 0;
      groupRef.current.position.set(position[0], position[1] + bob, position[2]);
      const targetScale = selected ? 1.32 : hovered ? 1.16 : 1;
      groupRef.current.scale.setScalar(
        MathUtils.lerp(groupRef.current.scale.x, targetScale, motion ? 0.14 : 1),
      );
    }
    if (gyroRef.current && motion) {
      gyroRef.current.rotation.z = t * 1.1 + index;
      gyroRef.current.rotation.x = Math.PI / 3 + Math.sin(t * 0.7) * 0.35;
    }
  });

  const setCursor = (event: ThreeEvent<PointerEvent>, value: string) =>
    (event.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", value);

  return (
    <group
      ref={groupRef}
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(node.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        setCursor(event, "pointer");
        onHover(node.id);
      }}
      onPointerOut={(event) => {
        setCursor(event, "");
        onHover(null);
      }}
    >
      <mesh>
        <icosahedronGeometry args={[baseRadius, 1]} />
        <meshStandardMaterial
          color={color}
          emissive={selected ? archPalette.light : color}
          emissiveIntensity={selected ? 0.65 : hovered ? 0.42 : node.hop === 0 ? 0.26 : 0.14}
          roughness={0.35}
          metalness={0.18}
          flatShading
        />
      </mesh>
      {/* Orbital gyroscope halo for seed and selected nodes */}
      {(selected || node.hop === 0) && (
        <mesh ref={gyroRef} rotation-x={Math.PI / 3}>
          <torusGeometry args={[baseRadius * 1.55, 0.022, 10, 36]} />
          <meshBasicMaterial
            color={selected ? "#FFF4D6" : archPalette.light}
            transparent
            opacity={selected ? 0.92 : 0.45}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}

const _pulseDummy = new Object3D();
const _pulsePos = new Vector3();

function EdgeFilaments({
  edges,
  positions,
  selectedId,
  motion,
}: {
  edges: KnowledgeGraphEdge[];
  positions: Map<string, Vec3>;
  selectedId: string | null;
  motion: boolean;
}) {
  const curves = useMemo(() => {
    return edges
      .map((edge) => {
        const a = positions.get(edge.source);
        const b = positions.get(edge.target);
        if (!a || !b) return null;
        const start = new Vector3(...a);
        const end = new Vector3(...b);
        const mid = start.clone().add(end).multiplyScalar(0.5);
        mid.y += 0.65 + start.distanceTo(end) * 0.09;
        const curve = new QuadraticBezierCurve3(start, mid, end);
        const geometry = new TubeGeometry(curve, 22, 0.024, 6, false);
        return { edge, curve, geometry };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [edges, positions]);

  useEffect(
    () => () => {
      for (const item of curves) item.geometry.dispose();
    },
    [curves],
  );

  const pulsesRef = useRef<InstancedMesh>(null);
  useFrame((state) => {
    const mesh = pulsesRef.current;
    if (!mesh || curves.length === 0) return;
    const t = motion ? state.clock.elapsedTime * 0.34 : 0.5;
    for (let i = 0; i < curves.length; i++) {
      const item = curves[i]!;
      const u = (t + i * 0.17) % 1;
      item.curve.getPointAt(u, _pulsePos);
      const active = selectedId === item.edge.source || selectedId === item.edge.target;
      _pulseDummy.position.copy(_pulsePos);
      _pulseDummy.scale.setScalar(active ? 0.095 : 0.06);
      _pulseDummy.updateMatrix();
      mesh.setMatrixAt(i, _pulseDummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {curves.map(({ edge, geometry }) => {
        const highlighted = selectedId === edge.source || selectedId === edge.target;
        return (
          <mesh key={`${edge.source}-${edge.target}-${edge.relation}`} geometry={geometry}>
            <meshBasicMaterial
              color={highlighted ? archPalette.light : "#6E9B88"}
              transparent
              opacity={highlighted ? 0.85 : 0.32}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
      {curves.length > 0 && (
        <instancedMesh
          ref={pulsesRef}
          args={[undefined, undefined, curves.length]}
          frustumCulled={false}
        >
          <octahedronGeometry args={[1, 0]} />
          <meshBasicMaterial color="#FFF3CC" toneMapped={false} />
        </instancedMesh>
      )}
    </group>
  );
}

const _camPos = new Vector3();
const _camTarget = new Vector3();
const _goalPos = new Vector3();
const _goalTarget = new Vector3();

function GraphCameraRig({
  positions,
  selectedId,
  motion,
}: {
  positions: Map<string, Vec3>;
  selectedId: string | null;
  motion: boolean;
}) {
  const initialized = useRef(false);

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const t = motion ? state.clock.elapsedTime * 0.11 : 0;
    const selectedPos = selectedId ? positions.get(selectedId) : undefined;

    if (selectedPos) {
      const [sx, sy, sz] = selectedPos;
      _goalTarget.set(sx * 0.7, sy, sz * 0.7);
      const angle = Math.atan2(sz, sx) + (motion ? Math.sin(t) * 0.25 : 0);
      _goalPos.set(sx + Math.cos(angle) * 6.5, sy + 4.4, sz + Math.sin(angle) * 6.5);
    } else {
      _goalTarget.set(0, 0.2, 0);
      _goalPos.set(Math.sin(t) * 14.5, 7.6 + Math.sin(t * 1.4) * 0.5, Math.cos(t) * 14.5);
    }

    if (!initialized.current || !motion) {
      _camPos.copy(_goalPos);
      _camTarget.copy(_goalTarget);
      initialized.current = true;
    } else {
      const step = Math.min(delta, 0.1);
      _camPos.lerp(_goalPos, 1 - Math.exp(-2.2 * step));
      _camTarget.lerp(_goalTarget, 1 - Math.exp(-2.6 * step));
    }

    camera.position.copy(_camPos);
    camera.lookAt(_camTarget);
  });

  return null;
}

const _labelAnchor = new Vector3();

function GraphLabelTracker({
  nodes,
  positions,
  elements,
  motion,
}: {
  nodes: KnowledgeGraphNode[];
  positions: Map<string, Vec3>;
  elements: RefObject<(HTMLDivElement | null)[]>;
  motion: boolean;
}) {
  useFrame((state) => {
    const { width, height } = state.size;
    const t = motion ? state.clock.elapsedTime : 0;
    nodes.forEach((node, index) => {
      const el = elements.current[index];
      if (!el) return;
      const pos = positions.get(node.id);
      if (!pos) {
        el.style.opacity = "0";
        return;
      }
      const bob = motion ? Math.sin(t * 1.15 + index * 0.9) * 0.12 : 0;
      _labelAnchor.set(pos[0], pos[1] + bob + 0.55, pos[2]).project(state.camera);
      const x = ((_labelAnchor.x + 1) / 2) * width;
      const y = ((1 - _labelAnchor.y) / 2) * height;
      const inFrame = _labelAnchor.z < 1 && x > 32 && x < width - 32 && y > 36 && y < height - 10;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = inFrame ? "1" : "0";
      el.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
