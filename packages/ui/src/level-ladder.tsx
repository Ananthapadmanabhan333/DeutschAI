import { cefrLevels, type CefrLevel } from "@deutschai/design-tokens";

import { cn } from "./utils";

interface LevelLadderProps {
  /** The level the learner has now (null if starting from zero). */
  current?: CefrLevel | null;
  /** The level the learner is aiming for. Marked with the stamp colour. */
  target?: CefrLevel | null;
  /** A lower level that is also accepted. */
  alsoAccepted?: CefrLevel | null;
  size?: "md" | "lg";
  className?: string;
}

function describe({ current, target, alsoAccepted }: LevelLadderProps): string {
  const parts = [];
  if (current !== undefined)
    parts.push(current ? `Current level ${current}` : "Starting from zero");
  if (target) parts.push(`target level ${target}`);
  if (alsoAccepted) parts.push(`${alsoAccepted} also accepted`);
  return parts.length ? parts.join(", ") : "No fixed level";
}

/**
 * The six CEFR levels as a ladder. The target level is stamped in yellow; levels the learner
 * has already reached are filled in petrol. This is DeutschAI's signature element: use it
 * wherever a level goal is shown, and nowhere decoratively.
 */
export function LevelLadder({ size = "md", className, ...levels }: LevelLadderProps) {
  const { current, target, alsoAccepted } = levels;
  const reached = current ? cefrLevels.indexOf(current) : -1;
  return (
    <figure className={cn("w-full", className)}>
      <ol className="grid grid-cols-6 items-end gap-1.5" aria-label={describe(levels)}>
        {cefrLevels.map((level, index) => {
          const isTarget = level === target;
          const isAlso = level === alsoAccepted;
          const isReached = index <= reached;
          return (
            <li
              key={level}
              aria-hidden
              className={cn(
                "flex flex-col justify-end rounded-sm border px-2 pb-1.5 font-heading font-semibold transition-colors",
                size === "lg" ? "text-base" : "text-sm",
                isTarget
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : isReached
                    ? "border-primary bg-primary text-primary-foreground"
                    : isAlso
                      ? "border-dashed border-stamp text-foreground"
                      : "border-border bg-card text-muted-foreground",
              )}
              // Rising steps: each level is a little taller than the last.
              style={{
                height: `${(size === "lg" ? 2.25 : 1.75) + index * (size === "lg" ? 0.55 : 0.4)}rem`,
              }}
            >
              {level}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
