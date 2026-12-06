import type { DistrictState, WorldLevel } from "@deutschai/domain";
import { useEffect, useMemo } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { timing } from "@/lib/motion";
import { MAP_SIZE, distancesAlong, mapPath, reachedLength, stops } from "@/lib/map-path";
import { useAppTheme } from "@/lib/theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Half the width of a stop's tap target, in map units: 60 units is about 50 points on a phone. */
const TARGET = 30;

export interface MapStop {
  level: WorldLevel;
  article: string;
  noun: string;
  state: DistrictState;
}

/**
 * The learning map drawn flat (animation stage 9): the path, a stop per district in its state,
 * the stretch the learner has opened in gold, and a ring on the chosen district that moves
 * along when another is chosen. Tapping a stop chooses it. A picture of the district list
 * below it, which is the control, so it is hidden from screen readers and skipped by the
 * keyboard.
 *
 * Motion uses the presets, so under Reduce Motion the ring and the gold path jump.
 */
export function FlatMap({
  districts,
  chosen,
  onChoose,
}: {
  districts: MapStop[];
  chosen: WorldLevel;
  onChoose: (level: WorldLevel) => void;
}) {
  const { colors } = useAppTheme();
  const levels = useMemo(() => districts.map((d) => d.level), [districts]);
  const path = mapPath(levels);
  const total = distancesAlong(levels).at(-1) ?? 0;
  const reached = reachedLength(districts);

  // The gold stretch draws from A1 on arrival, and grows when a district opens.
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.set(withTiming(reached, timing.progress));
  }, [drawn, reached]);
  const goldProps = useAnimatedProps(() => ({ strokeDashoffset: total - drawn.get() }));

  const [cx, cy] = stops[chosen];
  const ringX = useSharedValue(cx);
  const ringY = useSharedValue(cy);
  useEffect(() => {
    ringX.set(withTiming(cx, timing.slow));
    ringY.set(withTiming(cy, timing.slow));
  }, [cx, cy, ringX, ringY]);
  const ringProps = useAnimatedProps(() => ({ cx: ringX.get(), cy: ringY.get() }));

  const chosenStop = districts.find((d) => d.level === chosen);

  return (
    <View className="aspect-[4/3] w-full overflow-hidden rounded-3xl bg-sidebar" aria-hidden>
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <Defs>
          <RadialGradient id="map-glow" cx="70%" cy="20%" r="80%">
            <Stop offset="0%" stopColor={colors.stamp} stopOpacity={0.22} />
            <Stop offset="100%" stopColor={colors.stamp} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={MAP_SIZE.width} height={MAP_SIZE.height} fill="url(#map-glow)" />
        <Path
          d={path}
          fill="none"
          stroke={colors.sidebarForeground}
          strokeOpacity={0.3}
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <AnimatedPath
          d={path}
          fill="none"
          stroke={colors.stamp}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[total, total]}
          animatedProps={goldProps}
        />
        <Path
          d={path}
          fill="none"
          stroke={colors.sidebarForeground}
          strokeOpacity={0.55}
          strokeWidth={1.5}
          strokeDasharray={[4, 6]}
        />
        <AnimatedCircle
          r={27}
          fill="none"
          stroke={colors.stamp}
          strokeWidth={2.5}
          animatedProps={ringProps}
        />
        {districts.map((d) => {
          const [x, y] = stops[d.level];
          const locked = d.state === "locked";
          return (
            <G key={d.level}>
              <Circle
                cx={x}
                cy={y}
                r={20}
                fill={locked ? colors.sidebarAccent : colors.sidebarForeground}
                fillOpacity={locked ? 1 : 0.95}
              />
              <SvgText
                x={x}
                y={y + 5}
                textAnchor="middle"
                fontSize={15}
                fontFamily="PlayfairDisplay_600SemiBold"
                fill={locked ? colors.sidebarMutedForeground : colors.sidebar}
              >
                {d.level}
              </SvgText>
            </G>
          );
        })}
        {chosenStop && (
          <SvgText
            x={cx}
            y={cy > 220 ? cy - 36 : cy + 44}
            textAnchor="middle"
            fontSize={13}
            fontFamily="Inter_500Medium"
            fill={colors.sidebarForeground}
          >
            {`${chosenStop.article} ${chosenStop.noun}`}
          </SvgText>
        )}
      </Svg>
      {/* Thumb-sized tap targets over the stops, as plain views so they work on every
          platform. The box keeps the map's 4:3 shape, so map units convert to percentages. */}
      {districts.map((d) => {
        const [x, y] = stops[d.level];
        return (
          <Pressable
            key={d.level}
            focusable={false}
            accessible={false}
            onPress={() => onChoose(d.level)}
            style={{
              position: "absolute",
              left: `${((x - TARGET) / MAP_SIZE.width) * 100}%`,
              top: `${((y - TARGET) / MAP_SIZE.height) * 100}%`,
              width: `${((TARGET * 2) / MAP_SIZE.width) * 100}%`,
              height: `${((TARGET * 2) / MAP_SIZE.height) * 100}%`,
              borderRadius: 999,
            }}
          />
        );
      })}
    </View>
  );
}
