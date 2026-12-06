import type { MapLevel } from "@/components/three/architecture/districts";
import { cn } from "@/lib/utils";
import type { DistrictState } from "@/lib/world";

/** The path drawn flat: where the five stops sit, A1 bottom left to C1 top right. */
const stops: Record<MapLevel, [number, number]> = {
  A1: [60, 250],
  A2: [150, 190],
  B1: [250, 205],
  B2: [330, 130],
  C1: [235, 70],
};

/**
 * The learning map as a flat picture, for when there is no 3D (no WebGL, 3D off, or before
 * the scene has loaded): the path, a stop for each district in its state, and the chosen
 * one ringed. Decorative, like the scene it stands in for; the district list is the control.
 */
export function MapFallback({
  districts,
  chosen,
}: {
  districts: { level: MapLevel; state: DistrictState }[];
  chosen: MapLevel | null;
}) {
  const points = districts.map((d) => stops[d.level]);
  const path = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return (
    <svg
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
      className="size-full bg-sidebar text-sidebar-foreground"
    >
      <defs>
        <radialGradient id="map-glow" cx="70%" cy="20%" r="80%">
          <stop offset="0%" stopColor="var(--stamp)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--stamp)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#map-glow)" />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.6"
        strokeWidth="1.5"
        strokeDasharray="4 6"
      />
      {districts.map((d) => {
        const [x, y] = stops[d.level];
        const isChosen = chosen === d.level;
        return (
          <g key={d.level} transform={`translate(${x} ${y})`}>
            {isChosen && <circle r="27" fill="none" stroke="var(--stamp)" strokeWidth="2.5" />}
            <circle
              r="20"
              className={cn(
                d.state === "locked" ? "fill-sidebar-accent" : "fill-sidebar-foreground",
              )}
              fillOpacity={d.state === "locked" ? 1 : 0.95}
            />
            <text
              textAnchor="middle"
              dy="0.35em"
              className={cn(
                "font-heading text-[15px] font-semibold",
                d.state === "locked" ? "fill-sidebar-muted-foreground" : "fill-sidebar",
              )}
            >
              {d.level}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
