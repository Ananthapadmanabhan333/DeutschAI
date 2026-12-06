import { roomLayouts } from "@/components/three/architecture/room-layout";
import type { RoomSceneObject } from "@/components/three/scenes/room-scene";
import { cn } from "@/lib/utils";
import type { RoomId } from "@/lib/vocab-rooms";

/**
 * A vocabulary room drawn flat, as a plan seen from above: the walls (or the city square), a
 * dot where each object stands and the chosen one ringed with its word. Shown first, and kept
 * without WebGL or with 3D off. Decorative, like the scene it stands in for; the word list
 * is the control.
 */
export function RoomFallback({
  room,
  objects,
  chosen,
}: {
  room: RoomId;
  objects: RoomSceneObject[];
  chosen: string | null;
}) {
  const layout = roomLayouts[room];
  const [x0, x1] = layout.x;
  const [z0, z1] = layout.z;
  const margin = 0.8;
  const width = x1 - x0 + margin * 2;
  const depth = z1 - z0 + margin * 2;
  const scale = 400 / width;
  const px = (x: number) => (x - x0 + margin) * scale;
  const pz = (z: number) => (z - z0 + margin) * scale;
  const height = depth * scale;
  const chosenObject = objects.find((o) => o.key === chosen);
  const chosenSpot = chosenObject ? layout.pieces[chosenObject.key] : undefined;
  return (
    <svg
      viewBox={`0 0 400 ${height.toFixed(0)}`}
      preserveAspectRatio="xMidYMid meet"
      className="size-full bg-sidebar text-sidebar-foreground"
    >
      {room === "city" ? (
        <ellipse
          cx={px((x0 + x1) / 2)}
          cy={pz(-0.5)}
          rx={(7.6 * scale) | 0}
          ry={(7.6 * scale) | 0}
          fill="currentColor"
          fillOpacity="0.08"
        />
      ) : (
        <>
          <rect
            x={px(x0)}
            y={pz(z0)}
            width={(x1 - x0) * scale}
            height={(z1 - z0) * scale}
            fill="currentColor"
            fillOpacity="0.08"
          />
          <path
            d={`M${px(x1)} ${pz(z0)} L${px(x0)} ${pz(z0)} L${px(x0)} ${pz(z1)}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.6"
            strokeWidth="6"
          />
        </>
      )}
      {objects.map((object) => {
        const spot = layout.pieces[object.key];
        if (!spot) return null;
        const isChosen = object.key === chosen;
        return (
          <circle
            key={object.key}
            cx={px(spot.at[0])}
            cy={pz(spot.at[2])}
            r={Math.max(4, Math.min(spot.radius * scale, 26))}
            className={cn(isChosen ? "fill-stamp" : "fill-sidebar-foreground")}
            fillOpacity={isChosen ? 1 : 0.55}
          />
        );
      })}
      {chosenObject && chosenSpot && (
        <text
          x={px(chosenSpot.at[0])}
          y={pz(chosenSpot.at[2]) - Math.max(8, Math.min(chosenSpot.radius * scale, 26)) - 8}
          textAnchor="middle"
          lang="de"
          className="fill-sidebar-foreground font-heading text-[15px] font-semibold"
        >
          {chosenObject.label}
        </text>
      )}
    </svg>
  );
}
