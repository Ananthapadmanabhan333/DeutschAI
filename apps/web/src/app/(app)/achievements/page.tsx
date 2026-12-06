"use client";

import { formatDate } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { AwardIcon, BookOpenIcon, FlameIcon, TrophyIcon, type LucideIcon } from "lucide-react";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { LeaderboardCard } from "@/components/gamification/leaderboard-card";
import { LevelCard } from "@/components/gamification/level-card";
import { QuestBoard } from "@/components/gamification/quest-board";
import { XpHistory } from "@/components/gamification/xp-history";
import { useQuests, useXp } from "@/lib/api/gamification";
import {
  useAchievementCatalogue,
  useEarnedAchievements,
  useLessonProgress,
  useMe,
  useMotivation,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { enterClass, enterDelay } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Achievements (PRD GAM-FR-05, animation stage 6): the learner's level and rewards, today's
 * and this week's quests, the last 30 days of XP, the opt-in weekly leaderboard, and the
 * milestones earned and still ahead. Every figure comes from the server.
 */
export default function AchievementsPage() {
  const catalogue = useAchievementCatalogue();
  const earned = useEarnedAchievements();
  const failed = catalogue.error ?? earned.error;
  return (
    <>
      <StudioHeader
        icon={TrophyIcon}
        title="Achievements"
        description="Your level, quests and milestones: marks of real progress such as lessons, unit tests, texts and spoken answers, mocks, words you know well, and days you met your goal."
      />
      <div className={enterClass} style={enterDelay(0)}>
        <StatTiles />
      </div>
      <Gamification />
      <div className={cn("mt-10", enterClass)} style={enterDelay(5)}>
        {catalogue.isPending || earned.isPending ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : failed ? (
          <ErrorState
            error={failed}
            onRetry={() => {
              void catalogue.refetch();
              void earned.refetch();
            }}
          />
        ) : (
          <Milestones
            all={catalogue.data?.items ?? []}
            earned={new Map((earned.data ?? []).map((e) => [e.achievement.code, e.awarded_at]))}
          />
        )}
      </div>
    </>
  );
}

/** Level, quests, XP history and the leaderboard, each loading on its own. */
function Gamification() {
  const xp = useXp();
  const quests = useQuests();
  const me = useMe();
  const account = me.data?.user_id ?? "device";
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={cn("min-w-0", enterClass)} style={enterDelay(1)}>
          {xp.isPending ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : xp.isError ? (
            <ErrorState error={xp.error} onRetry={() => void xp.refetch()} />
          ) : (
            <LevelCard xp={xp.data} account={account} />
          )}
        </div>
        <div className={cn("min-w-0", enterClass)} style={enterDelay(2)}>
          {quests.isPending ? (
            <Skeleton className="h-96 rounded-2xl" />
          ) : quests.isError ? (
            <ErrorState error={quests.error} onRetry={() => void quests.refetch()} />
          ) : (
            <QuestBoard quests={quests.data} />
          )}
        </div>
      </div>
      {xp.data && (
        <div className={enterClass} style={enterDelay(3)}>
          <XpHistory days={xp.data.days} />
        </div>
      )}
      <div className={enterClass} style={enterDelay(4)}>
        <LeaderboardCard />
      </div>
    </div>
  );
}

function Milestones({
  all,
  earned,
}: {
  all: { code: string; title: string; description: string }[];
  earned: Map<string, string>;
}) {
  const reached = all.filter((a) => earned.has(a.code));
  const ahead = all.filter((a) => !earned.has(a.code));
  return (
    <div className="space-y-10">
      <section aria-labelledby="earned-title" className="space-y-3">
        <h2 id="earned-title" className="text-2xl font-semibold">
          Earned ({reached.length})
        </h2>
        {reached.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            None yet. Finishing your first lesson earns the first one.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reached.map((a) => (
              <li key={a.code} className="flex gap-4 rounded-2xl border bg-card p-5 shadow-card">
                <span
                  className="grid size-12 shrink-0 place-items-center rounded-full bg-stamp text-stamp-foreground shadow-card ring-4 ring-stamp/25"
                  aria-hidden
                >
                  <AwardIcon className="size-6" />
                </span>
                <div className="space-y-1">
                  <p className="font-heading text-lg font-semibold">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{a.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDate(earned.get(a.code) ?? "")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {ahead.length > 0 && (
        <section aria-labelledby="ahead-title" className="space-y-3">
          <h2 id="ahead-title" className="text-2xl font-semibold">
            Still ahead
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ahead.map((a) => (
              <li key={a.code} className="flex gap-4 rounded-2xl border border-dashed p-5">
                <span
                  className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-dashed text-muted-foreground"
                  aria-hidden
                >
                  <AwardIcon className="size-6" />
                </span>
                <div className="space-y-1">
                  <p className="font-medium text-muted-foreground">{a.title}</p>
                  <p className="text-sm text-muted-foreground">{a.description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** The four figures at the top: streak, milestones, lessons completed and the CEFR level. */
function StatTiles() {
  const motivation = useMotivation();
  const progress = useLessonProgress();
  const earned = useEarnedAchievements();
  const me = useMe();
  const level = me.data?.profile?.current_level ?? null;
  const lessons = progress.data?.items.filter((p) => p.status === "completed").length;
  const tiles: {
    icon: LucideIcon;
    value: string;
    label: string;
    tone: string;
    iconTone: string;
  }[] = [
    {
      icon: FlameIcon,
      value: motivation.data ? `${motivation.data.streak.current}-day` : "–",
      label: "Streak",
      tone: "bg-terracotta/10",
      iconTone: "text-terracotta",
    },
    {
      icon: AwardIcon,
      value: earned.data ? String(earned.data.length) : "–",
      label: earned.data?.length === 1 ? "Milestone" : "Milestones",
      tone: "bg-stamp/20",
      iconTone: "text-stamp-foreground dark:text-stamp",
    },
    {
      icon: BookOpenIcon,
      value: lessons === undefined ? "–" : String(lessons),
      label: lessons === 1 ? "Lesson" : "Lessons",
      tone: "bg-secondary",
      iconTone: "text-primary",
    },
    {
      icon: TrophyIcon,
      value: level ?? "–",
      label: level ? `German level: ${levelNames[level]}` : "German level not set",
      tone: "bg-stamp/20",
      iconTone: "text-stamp-foreground dark:text-stamp",
    },
  ];
  return (
    <dl className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <div
          key={t.label}
          className={cn(
            "flex flex-col items-center gap-1 rounded-3xl px-4 py-6 text-center",
            t.tone,
          )}
        >
          <dt className="order-last text-sm text-muted-foreground">{t.label}</dt>
          <dd className="flex flex-col items-center gap-1">
            <t.icon className={cn("mb-1 size-8", t.iconTone)} aria-hidden />
            <span className="font-heading text-3xl font-semibold">{t.value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
