import { cefrLevels, type CefrLevel } from "@deutschai/design-tokens";
import { View } from "react-native";

import { cn } from "@/lib/utils";

import { Text } from "./text";

interface LevelLadderProps {
  current?: CefrLevel | null;
  target?: CefrLevel | null;
  alsoAccepted?: CefrLevel | null;
}

export function describeLevels({ current, target, alsoAccepted }: LevelLadderProps): string {
  const parts: string[] = [];
  if (current !== undefined)
    parts.push(current ? `Current level ${current}` : "Starting from zero");
  if (target) parts.push(`target level ${target}`);
  if (alsoAccepted) parts.push(`${alsoAccepted} also accepted`);
  return parts.length ? parts.join(", ") : "No fixed level";
}

/** The six CEFR levels as rising steps: reached in petrol, the target stamped in yellow. */
export function LevelLadder(props: LevelLadderProps) {
  const { current, target, alsoAccepted } = props;
  const reached = current ? cefrLevels.indexOf(current) : -1;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeLevels(props)}
      className="flex-row items-end gap-1.5"
    >
      {cefrLevels.map((level, index) => {
        const isTarget = level === target;
        const isReached = index <= reached;
        const isAlso = level === alsoAccepted;
        return (
          <View
            key={level}
            style={{ height: 30 + index * 7 }}
            className={cn(
              "flex-1 justify-end rounded-sm border px-1.5 pb-1",
              isTarget
                ? "border-stamp bg-stamp"
                : isReached
                  ? "border-primary bg-primary"
                  : isAlso
                    ? "border-dashed border-stamp bg-card"
                    : "border-border bg-card",
            )}
          >
            <Text
              variant="label"
              className={cn(
                "font-heading text-xs",
                isTarget
                  ? "text-stamp-foreground"
                  : isReached
                    ? "text-primary-foreground"
                    : "text-muted-foreground",
              )}
            >
              {level}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
