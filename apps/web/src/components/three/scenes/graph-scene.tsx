"use client";

import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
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

import { GoldenFireflies, TwilightStars } from "../architecture/ambient-fx";
import type { Vec3 } from "../architecture/geometry";
import { archPalette } from "../architecture/palette";
import { SceneCanvas } from "../scene-canvas";
import type { SceneProps } from "../scene-host";

/**
 * Interactive 3D German Knowledge Graph Constellation for the GraphRAG AI Tutor.
 * Nodes orbit on concentric CEFR rings (A1 inner -> C1 outer) around a glowing linguistic
 * core nucleus, connected by curved energy filaments with live dual-pulse GraphRAG signals.
 * Supports full 360° drag-to-orbit, scroll-wheel zoom, hover neighborhood isolation, and
 * auto-orbit toggle.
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
  const rootRef = useRef<HTMLDivElement>(null);
  const labelElements = useRef<(HTMLDivElement | null)[]>([]);
  const orbitRef = useRef({ yaw: 0, pitch: 0.42, zoom: 1, dragging: false, lastX: 0, lastY: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [orbited, setOrbited] = useState(false);

  const positions = useMemo(() => layoutGraphNodes(nodes), [nodes]);
  const motion = !reducedMotion;

  const activeFocusId = hoveredId ?? selectedId;
  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId) return set;
    set.add(activeFocusId);
    for (const edge of edges) {
      if (edge.source === activeFocusId) set.add(edge.target);
      if (edge.target === activeFocusId) set.add(edge.source);
    }
    return set;
  }, [activeFocusId, edges]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement | null)?.closest("button")) return;
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
    };
    const onMove = (event: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = event.clientX - orbitRef.current.lastX;
      const dy = event.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = event.clientX;
      orbitRef.current.lastY = event.clientY;
      orbitRef.current.yaw += dx * 0.008;
      orbitRef.current.pitch = MathUtils.clamp(orbitRef.current.pitch + dy * 0.006, 0.12, 1.15);
      setOrbited(true);
    };
    const onUp = () => {
      orbitRef.current.dragging = false;
    };
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 1) return;
      event.preventDefault();
      orbitRef.current.zoom = MathUtils.clamp(
        orbitRef.current.zoom + event.deltaY * 0.0009,
        0.58,
        1.55,
      );
      setOrbited(true);
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const resetView = () => {
    orbitRef.current.yaw = 0;
    orbitRef.current.pitch = 0.42;
    orbitRef.current.zoom = 1;
    setOrbited(false);
    setAutoOrbit(true);
  };

  return (
    <div ref={rootRef} className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing">
      <SceneCanvas
        quality={quality}
        active={active}
        ambient={motion}
        camera={{ position: [0, 7.6, 13.8], fov: 46, near: 0.1, far: 140 }}
        onReady={onReady}
        onError={onError}
      >
        <color attach="background" args={["#0D211B"]} />
        <fog attach="fog" args={["#0D211B", 18, 52]} />
        <ambientLight intensity={0.75} color="#F7F2E9" />
        <pointLight position={[6, 10, 8]} intensity={2.4} color="#FFF1DC" />
        <pointLight position={[-8, -4, -6]} intensity={1.3} color="#5F8F7C" />
        <pointLight position={[0, 1.2, 0]} intensity={1.1} color="#D7B56D" distance={10} />

        <CoreNucleus motion={motion} />

        <Constellation
          nodes={nodes}
          edges={edges}
          positions={positions}
          selectedId={selectedId}
          hoveredId={hoveredId}
          connectedIds={connectedIds}
          motion={motion}
          onHover={setHoveredId}
          onSelect={onSelect}
        />

        <TwilightStars
          count={quality === "low" ? 36 : 72}
          radius={36}
          seed={419}
          opacity={0.55}
          motion={motion}
        />

        <GoldenFireflies
          count={quality === "low" ? 16 : 32}
          center={[0, 0.5, 0]}
          spread={[17, 6.5, 17]}
          size={0.058}
          seed={409}
          motion={motion}
        />

        <GraphCameraRig
          positions={positions}
          selectedId={selectedId}
          orbit={orbitRef}
          autoOrbit={autoOrbit}
          motion={motion}
        />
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
          const isRelated = !activeFocusId || connectedIds.has(node.id);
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
                  "pointer-events-auto flex -translate-x-1/2 -translate-y-full cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs shadow-raised backdrop-blur-md transition-all",
                  isSelected
                    ? "scale-105 border-stamp bg-stamp font-semibold text-stamp-foreground"
                    : isHovered
                      ? "scale-105 border-stamp/80 bg-sidebar text-sidebar-foreground"
                      : isRelated
                        ? "border-white/20 bg-sidebar/90 text-sidebar-foreground hover:bg-sidebar"
                        : "border-white/10 bg-sidebar/55 text-sidebar-muted-foreground opacity-65 hover:opacity-100",
                )}
              >
                <span className="font-heading text-[10px] font-bold tracking-wide opacity-80">
                  {node.level}
                </span>
                <span lang="de" className="max-w-[105px] truncate sm:max-w-[140px]">
                  {node.german_term}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Top-right constellation controls (orbit play/pause + reset) */}
      <div className="pointer-events-none absolute top-3 right-3 flex items-center gap-1.5" aria-hidden>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setAutoOrbit((v) => !v)}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-sidebar/80 px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground shadow-sm backdrop-blur-md hover:bg-sidebar"
        >
          {autoOrbit ? <PauseIcon className="size-3" /> : <PlayIcon className="size-3" />}
          {autoOrbit ? "Pause orbit" : "Orbit"}
        </button>
        {orbited && (
          <button
            type="button"
            tabIndex={-1}
            onClick={resetView}
            className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-sidebar/80 px-2.5 py-1 text-[11px] font-medium text-sidebar-foreground shadow-sm backdrop-blur-md hover:bg-sidebar"
          >
            <RotateCcwIcon className="size-3" />
            Reset
          </button>
        )}
      </div>

      {/* Bottom-left color legend */}
      <div
        className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2 rounded-full border border-white/12 bg-sidebar/75 px-3 py-1 text-[10px] text-sidebar-foreground/85 backdrop-blur-md max-sm:hidden"
        aria-hidden
      >
        {[
          ["Case", KIND_COLOR.case],
          ["Grammar", KIND_COLOR.grammar],
          ["Syntax", KIND_COLOR.syntax],
          ["Trap", KIND_COLOR.trap],
        ].map(([label, hex]) => (
          <span key={label} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ backgroundColor: hex }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Central rotating geometric core nucleus anchoring the A1–C1 linguistic galaxy. */
function CoreNucleus({ motion }: { motion: boolean }) {
  const outerRef = useRef<Mesh>(null);
  const innerRef = useRef<Mesh>(null);

  useFrame((state) => {
    const t = motion ? state.clock.elapsedTime : 0;
    if (outerRef.current) {
      outerRef.current.rotation.y = t * 0.25;
      outerRef.current.rotation.x = t * 0.14;
    }
    if (innerRef.current) {
      innerRef.current.rotation.y = -t * 0.45;
      const pulse = motion ? 1 + Math.sin(t * 2.1) * 0.08 : 1;
      innerRef.current.scale.setScalar(pulse);
    }
  });

  return (
    <group position={[0, -0.1, 0]}>
      <mesh ref={outerRef}>
        <icosahedronGeometry args={[0.92, 0]} />
        <meshBasicMaterial
          color={archPalette.light}
          wireframe
          transparent
          opacity={0.35}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={innerRef}>
        <octahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial
          color="#5F8F7C"
          emissive={archPalette.light}
          emissiveIntensity={0.45}
          roughness={0.3}
          metalness={0.2}
          flatShading
        />
      </mesh>
    </group>
  );
}

function Constellation({
  nodes,
  edges,
  positions,
  selectedId,
  hoveredId,
  connectedIds,
  motion,
  onHover,
  onSelect,
}: {
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  positions: Map<string, Vec3>;
  selectedId: string | null;
  hoveredId: string | null;
  connectedIds: Set<string>;
  motion: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const focusId = hoveredId ?? selectedId;

  return (
    <group>
      {/* Concentric CEFR orbital rings (A1 -> C1) */}
      {Object.entries(LEVEL_RADIUS).map(([lvl, radius]) => (
        <mesh key={lvl} rotation-x={-Math.PI / 2} position-y={-0.35}>
          <ringGeometry args={[radius - 0.025, radius + 0.025, 80]} />
          <meshBasicMaterial
            color={lvl === "A1" || lvl === "C1" ? archPalette.light : "#5F8F7C"}
            transparent
            opacity={0.24}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Subtle radial compass spokes across the orbital plane */}
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={idx}
          position-y={-0.36}
          rotation={[0, (idx * Math.PI) / 4, 0]}
        >
          <boxGeometry args={[14.8, 0.008, 0.014]} />
          <meshBasicMaterial color="#5F8F7C" transparent opacity={0.12} depthWrite={false} />
        </mesh>
      ))}

      {/* Curved relation filaments + animated dual GraphRAG signal pulses */}
      <EdgeFilaments edges={edges} positions={positions} focusId={focusId} motion={motion} />

      {/* Linguistic nodes */}
      {nodes.map((node, index) => {
        const pos = positions.get(node.id) ?? [0, 0, 0];
        const dimmed = Boolean(focusId) && !connectedIds.has(node.id);
        return (
          <GraphNodeOrb
            key={node.id}
            node={node}
            index={index}
            position={pos}
            selected={node.id === selectedId}
            hovered={node.id === hoveredId}
            dimmed={dimmed}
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
  dimmed,
  motion,
  onHover,
  onSelect,
}: {
  node: KnowledgeGraphNode;
  index: number;
  position: Vec3;
  selected: boolean;
  hovered: boolean;
  dimmed: boolean;
  motion: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const groupRef = useRef<Group>(null);
  const gyroRef = useRef<Mesh>(null);
  const color = KIND_COLOR[node.kind] ?? archPalette.light;
  const baseRadius = node.hop === 0 ? 0.35 : 0.26;

  useFrame((state) => {
    const t = motion ? state.clock.elapsedTime : 0;
    if (groupRef.current) {
      const bob = motion ? Math.sin(t * 1.15 + index * 0.9) * 0.12 : 0;
      groupRef.current.position.set(position[0], position[1] + bob, position[2]);
      const targetScale = selected ? 1.36 : hovered ? 1.2 : dimmed ? 0.86 : 1;
      groupRef.current.scale.setScalar(
        MathUtils.lerp(groupRef.current.scale.x, targetScale, motion ? 0.14 : 1),
      );
    }
    if (gyroRef.current && motion) {
      gyroRef.current.rotation.z = t * 1.15 + index;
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
          emissiveIntensity={
            selected ? 0.75 : hovered ? 0.48 : dimmed ? 0.06 : node.hop === 0 ? 0.28 : 0.16
          }
          roughness={0.32}
          metalness={0.22}
          flatShading
        />
      </mesh>
      {/* Orbital gyroscope halo for seed, hovered, and selected nodes */}
      {(selected || hovered || node.hop === 0) && (
        <mesh ref={gyroRef} rotation-x={Math.PI / 3}>
          <torusGeometry args={[baseRadius * 1.58, 0.024, 10, 40]} />
          <meshBasicMaterial
            color={selected ? "#FFF4D6" : archPalette.light}
            transparent
            opacity={selected ? 0.95 : hovered ? 0.75 : 0.42}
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
  focusId,
  motion,
}: {
  edges: KnowledgeGraphEdge[];
  positions: Map<string, Vec3>;
  focusId: string | null;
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
        const geometry = new TubeGeometry(curve, 24, 0.024, 6, false);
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

  // Two travelling pulses per edge for energetic GraphRAG signal flow
  const pulsesRef = useRef<InstancedMesh>(null);
  const pulseCount = curves.length * 2;

  useFrame((state) => {
    const mesh = pulsesRef.current;
    if (!mesh || pulseCount === 0) return;
    const baseT = motion ? state.clock.elapsedTime : 0.5;
    let idx = 0;
    for (let i = 0; i < curves.length; i++) {
      const item = curves[i]!;
      const active = focusId === item.edge.source || focusId === item.edge.target;
      const speed = active ? 0.52 : 0.28;
      for (let p = 0; p < 2; p++) {
        const u = (baseT * speed + i * 0.17 + p * 0.5) % 1;
        item.curve.getPointAt(u, _pulsePos);
        _pulseDummy.position.copy(_pulsePos);
        _pulseDummy.scale.setScalar(active ? 0.1 : focusId ? 0.04 : 0.062);
        _pulseDummy.updateMatrix();
        mesh.setMatrixAt(idx++, _pulseDummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {curves.map(({ edge, geometry }) => {
        const highlighted = focusId === edge.source || focusId === edge.target;
        return (
          <mesh key={`${edge.source}-${edge.target}-${edge.relation}`} geometry={geometry}>
            <meshBasicMaterial
              color={highlighted ? archPalette.light : "#6E9B88"}
              transparent
              opacity={highlighted ? 0.88 : focusId ? 0.14 : 0.32}
              toneMapped={false}
              depthWrite={false}
            />
          </mesh>
        );
      })}
      {pulseCount > 0 && (
        <instancedMesh
          ref={pulsesRef}
          args={[undefined, undefined, pulseCount]}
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
  orbit,
  autoOrbit,
  motion,
}: {
  positions: Map<string, Vec3>;
  selectedId: string | null;
  orbit: RefObject<{ yaw: number; pitch: number; zoom: number; dragging: boolean }>;
  autoOrbit: boolean;
  motion: boolean;
}) {
  const initialized = useRef(false);
  const spin = useRef(0);

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera;
    const step = Math.min(delta, 0.1);
    if (motion && autoOrbit && !orbit.current.dragging) {
      spin.current += step * 0.12;
    }

    const totalYaw = orbit.current.yaw + spin.current;
    const pitch = orbit.current.pitch;
    const zoom = orbit.current.zoom;
    const selectedPos = selectedId ? positions.get(selectedId) : undefined;

    if (selectedPos) {
      const [sx, sy, sz] = selectedPos;
      _goalTarget.set(sx * 0.65, sy, sz * 0.65);
      const dist = 8.4 * zoom;
      const baseAngle = Math.atan2(sz, sx) + orbit.current.yaw + (autoOrbit ? Math.sin(spin.current) * 0.25 : 0);
      _goalPos.set(
        _goalTarget.x + Math.cos(baseAngle) * Math.cos(pitch) * dist,
        _goalTarget.y + Math.sin(pitch) * dist + 1.2,
        _goalTarget.z + Math.sin(baseAngle) * Math.cos(pitch) * dist,
      );
    } else {
      _goalTarget.set(0, 0.1, 0);
      const dist = 15.6 * zoom;
      _goalPos.set(
        Math.sin(totalYaw) * Math.cos(pitch) * dist,
        Math.sin(pitch) * dist + 0.8,
        Math.cos(totalYaw) * Math.cos(pitch) * dist,
      );
    }

    if (!initialized.current || !motion) {
      _camPos.copy(_goalPos);
      _camTarget.copy(_goalTarget);
      initialized.current = true;
    } else {
      _camPos.lerp(_goalPos, 1 - Math.exp(-3.0 * step));
      _camTarget.lerp(_goalTarget, 1 - Math.exp(-3.2 * step));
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
      const inFrame = _labelAnchor.z < 1 && x > 32 && x < width - 32 && y > 36 && y < height - 38;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = inFrame ? "1" : "0";
      el.style.visibility = inFrame ? "" : "hidden";
    });
  });
  return null;
}
