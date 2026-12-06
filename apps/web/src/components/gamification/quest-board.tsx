"use client";

import { formatDate } from "@deutschai/domain";
import { CheckIcon } from "lucide-react";

import type { Quest, Quests } from "@/lib/api/gamification";
import { cn } from "@/lib/utils";

/**
 * Today's and this week's quests (animation stage 6): progress towards each target and its
 * bonus, which the server grants once per day or week when the work is done.
 */
export function QuestBoard({ quests }: { quests: Quests }) {
  return (
    <section
      aria-labelledby="quests-title"
      className="flex h-full flex-col rounded-2xl border bg-card p-5 shadow-card sm:p-6"
    >
      <h2 id="quests-title" className="text-2xl font-semibold">
        Quests
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Bonus XP for steady practice, granted once each day or week when the work is done.
      </p>
      <QuestGroup title="Today" note="New ones tomorrow." quests={quests.daily} />
      <QuestGroup
        title="This week"
        note={`Until ${formatDate(quests.week_end)}.`}
        quests={quests.weekly}
      />
    </section>
  );
}

function QuestGroup({ title, note, quests }: { title: string; note: string; quests: Quest[] }) {
  if (quests.length === 0) return null;
  const done = quests.filter((q) => q.completed).length;
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-xs text-muted-foreground">
          {done} of {quests.length} done. {note}
        </p>
      </div>
      <ul className="mt-2 space-y-2" aria-label={`${title}'s quests`}>
        {quests.map((quest) => (
          <QuestRow key={quest.code} quest={quest} />
        ))}
      </ul>
    </div>
  );
}

function QuestRow({ quest }: { quest: Quest }) {
  const share = Math.min(1, quest.progress / quest.target);
  return (
    <li
      className={cn("rounded-xl border p-3", quest.completed && "border-primary/40 bg-primary/5")}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border",
            quest.completed ? "border-primary bg-primary text-primary-foreground" : "border-input",
          )}
        >
          {quest.completed && <CheckIcon className="size-3" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className={cn("text-sm font-medium", quest.completed && "text-muted-foreground")}>
            {quest.title}
          </p>
          <p className="text-xs text-muted-foreground">{quest.description}</p>
        </div>
        <span className="shrink-0 rounded-full bg-stamp/25 px-2 py-0.5 text-xs font-semibold tabular-nums">
          +{quest.xp} XP
        </span>
      </div>
      {quest.target > 1 && (
        <div
          role="progressbar"
          aria-label={quest.title}
          aria-valuemin={0}
          aria-valuemax={quest.target}
          aria-valuenow={quest.progress}
          aria-valuetext={`${quest.progress} of ${quest.target}`}
          className="mt-2.5 ml-8 flex items-center gap-2"
        >
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <span
              className="block h-full origin-left rounded-full bg-primary transition-[width] duration-500 motion-safe:animate-fill-bar"
              style={{ width: `${share * 100}%` }}
            />
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {quest.progress}/{quest.target}
          </span>
        </div>
      )}
      <span className="sr-only">{quest.completed ? "(done)" : "(to do)"}</span>
    </li>
  );
}
