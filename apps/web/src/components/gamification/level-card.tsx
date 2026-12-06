"use client";

import { LockIcon, SparklesIcon } from "lucide-react";

import { ProgressRing } from "@deutschai/ui/progress-ring";
import type { XpSummary } from "@/lib/api/gamification";
import { useSeenRise } from "@/lib/use-seen-count";
import { cn } from "@/lib/utils";

/** The ring round the level badge: the best frame the learner has unlocked. */
const frames = {
  frame_gold: "ring-stamp",
  frame_silver: "ring-[#C3CBCF]",
  frame_bronze: "ring-[#B5804F]",
} as const;

export function frameFor(rewards: XpSummary["rewards"]): keyof typeof frames | null {
  for (const code of ["frame_gold", "frame_silver", "frame_bronze"] as const) {
    if (rewards.some((r) => r.code === code && r.unlocked)) return code;
  }
  return null;
}

/**
 * The learner's XP level (animation stage 6): the badge with its frame, progress to the next
 * level, today's XP and the rewards by level. After a level-up since the last visit the badge
 * arrives with the screen's one celebration, and a screen reader hears it once.
 */
export function LevelCard({ xp, account }: { xp: XpSummary; account: string }) {
  const { level } = xp;
  const rose = useSeenRise(`level.${account}`, level.level);
  const frame = frameFor(xp.rewards);
  const toNext = level.next_level_floor - level.xp_total;
  return (
    <section
      aria-labelledby="level-title"
      className="flex h-full flex-col rounded-2xl bg-sidebar p-5 text-sidebar-foreground shadow-raised sm:p-6"
    >
      <h2 id="level-title" className="sr-only">
        Your level
      </h2>
      <div className="flex flex-wrap items-center gap-5">
        <ProgressRing
          value={Math.round(level.progress * 100)}
          max={100}
          size={124}
          thickness={8}
          tone="stamp"
          label={`Level ${level.level}`}
          valueText={`${level.xp_total - level.level_floor} of ${level.next_level_floor - level.level_floor} XP through level ${level.level}`}
          className="[&_.stroke-secondary]:stroke-sidebar-accent"
        >
          <span
            className={cn(
              "grid size-20 place-items-center rounded-full bg-sidebar-accent",
              frame && `ring-4 ${frames[frame]}`,
              rose && "motion-safe:animate-level-up",
            )}
          >
            <span className="leading-none">
              <span className="block text-[0.7rem] text-sidebar-muted-foreground">Level</span>
              <span className="block font-heading text-3xl font-semibold tabular-nums">
                {level.level}
              </span>
            </span>
          </span>
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-heading text-3xl font-semibold tabular-nums">
            {level.xp_total.toLocaleString("en")} XP
          </p>
          <p className="text-sm text-sidebar-muted-foreground">
            {toNext.toLocaleString("en")} XP to level {level.level + 1}.{" "}
            {xp.xp_today > 0 ? `${xp.xp_today} earned today.` : "None earned yet today."}
          </p>
          {rose && (
            <p
              role="status"
              className="inline-flex items-center gap-1.5 rounded-full bg-stamp px-3 py-1 text-sm font-medium text-stamp-foreground"
            >
              <SparklesIcon className="size-4" aria-hidden />
              You reached level {level.level}
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 border-t border-sidebar-border pt-5">
        <h3 className="text-sm font-medium">Rewards</h3>
        <p className="mt-0.5 text-xs text-sidebar-muted-foreground">
          Unlocked by your level, which comes only from your work. Never sold.
        </p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Rewards by level">
          {xp.rewards.map((reward) => (
            <li
              key={reward.code}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2",
                reward.unlocked
                  ? "bg-sidebar-accent"
                  : "border border-dashed border-sidebar-border",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full font-heading text-sm font-semibold",
                  reward.unlocked
                    ? "bg-stamp text-stamp-foreground"
                    : "bg-transparent text-sidebar-muted-foreground",
                )}
              >
                {reward.unlocked ? reward.level : <LockIcon className="size-3.5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{reward.title}</span>
                <span className="block text-xs text-sidebar-muted-foreground">
                  {reward.unlocked ? reward.description : `Unlocks at level ${reward.level}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
