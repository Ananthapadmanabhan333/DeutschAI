"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  CheckCircle2Icon,
  ClockIcon,
  LanguagesIcon,
  ScrollTextIcon,
  ZapIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import {
  useConversations,
  useLessonProgress,
  useMistakeSummary,
  useMotivation,
  useReviewStats,
  type CefrLevel,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

export interface DailyMission {
  id: string;
  title: string;
  objective: string;
  difficulty: "Standard" | "Focused" | "Mastery";
  cefr: CefrLevel;
  current: number;
  target: number;
  unit: string;
  xpReward: number;
  done: boolean;
  href: string;
  icon: LucideIcon;
}

function isSameDay(iso: string | null | undefined) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/**
 * AAA Game-Inspired Daily Missions Board:
 * Every mission tracks real user activity from FastAPI (reviews, lessons, daily minutes,
 * grammar mistakes, and AI Tutor dialogues) — zero synthetic mock counters.
 */
export function DailyMissionsBoard({ level }: { level: CefrLevel }) {
  const motivation = useMotivation();
  const reviews = useReviewStats();
  const progress = useLessonProgress();
  const mistakes = useMistakeSummary();
  const conversations = useConversations();

  const reviewedToday = reviews.data?.reviewed_today ?? 0;
  const lessonsToday = (progress.data?.items ?? []).filter((p) => isSameDay(p.completed_at)).length;
  const todayMinutes = motivation.data?.today.minutes ?? 0;
  const goalMinutes = motivation.data?.today.goal_minutes ?? 10;
  const openMistakes = (mistakes.data ?? []).reduce((sum, m) => sum + m.unresolved, 0);
  const convToday = (conversations.data?.pages[0]?.items ?? []).filter((c) =>
    isSameDay(c.last_message_at ?? c.created_at),
  ).length;

  const missions: DailyMission[] = [
    {
      id: "vocab-10",
      title: "Master 10 Vocabulary Words",
      objective: "Review flashcards with articles (der/die/das) and pronunciation.",
      difficulty: "Standard",
      cefr: level,
      current: Math.min(reviewedToday, 10),
      target: 10,
      unit: "words",
      xpReward: 50,
      done: reviewedToday >= 10,
      href: "/review",
      icon: LanguagesIcon,
    },
    {
      id: "lesson-1",
      title: "Finish One Structured Lesson",
      objective: "Advance your current CEFR module and pass its comprehension drill.",
      difficulty: "Focused",
      cefr: level,
      current: Math.min(lessonsToday, 1),
      target: 1,
      unit: "lesson",
      xpReward: 80,
      done: lessonsToday >= 1,
      href: "/courses",
      icon: BookOpenIcon,
    },
    {
      id: "grammar-focus",
      title: openMistakes > 0 ? "Resolve Grammar Mistakes" : "Master Articles & Cases",
      objective:
        openMistakes > 0
          ? `Clear ${Math.min(openMistakes, 3)} recurring error${openMistakes === 1 ? "" : "s"} in your mistake log.`
          : "Practice Nominativ, Akkusativ and Dativ patterns in Grammar Academy.",
      difficulty: "Mastery",
      cefr: level,
      current: openMistakes === 0 ? 1 : 0,
      target: 1,
      unit: "drill",
      xpReward: 65,
      done: openMistakes === 0 && (mistakes.data?.length ?? 0) > 0,
      href: openMistakes > 0 ? "/mistakes" : "/grammar",
      icon: ScrollTextIcon,
    },
    {
      id: "ai-dialogue",
      title: "Five-Minute German Conversation",
      objective: "Speak or chat with your CEFR-aware AI Tutor in Learning or Immersion Mode.",
      difficulty: "Focused",
      cefr: level,
      current: Math.min(convToday, 1),
      target: 1,
      unit: "session",
      xpReward: 75,
      done: convToday >= 1,
      href: "/tutor",
      icon: BotIcon,
    },
    {
      id: "daily-minutes",
      title: `Study ${goalMinutes} Focused Minutes`,
      objective: "Build lasting recall and ignite today's learning streak flame.",
      difficulty: "Standard",
      cefr: level,
      current: Math.min(todayMinutes, goalMinutes),
      target: goalMinutes,
      unit: "min",
      xpReward: 50,
      done: motivation.data?.today.goal_met ?? false,
      href: "/practice",
      icon: ClockIcon,
    },
  ];

  const completedCount = missions.filter((m) => m.done).length;

  return (
    <section
      aria-labelledby="daily-missions-heading"
      className="rounded-3xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-terracotta uppercase">
            Daily Operations · Educational Tasks
          </p>
          <h2 id="daily-missions-heading" className="font-heading text-2xl font-semibold">
            Daily Missions
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border bg-muted px-3 py-1 text-xs font-semibold tabular-nums">
            {completedCount}/{missions.length} Completed
          </span>
          <Link
            href="/achievements"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Quests &amp; rewards →
          </Link>
        </div>
      </div>

      <ul className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
        {missions.map((m) => {
          const Icon = m.icon;
          const pct = Math.min(100, Math.round((m.current / Math.max(m.target, 1)) * 100));
          return (
            <li key={m.id}>
              <Link
                href={m.href}
                className={cn(
                  "aaa-card group flex h-full flex-col justify-between gap-4 rounded-2xl p-4 hover:border-primary/45 hover:shadow-raised motion-safe:hover:-translate-y-0.5",
                  m.done && "border-success/40 bg-success/[0.04]",
                )}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        m.done
                          ? "bg-success/15 text-success"
                          : "bg-sidebar text-stamp shadow-sm",
                      )}
                    >
                      {m.done ? (
                        <CheckCircle2Icon className="size-4" aria-hidden />
                      ) : (
                        <Icon className="size-4" aria-hidden />
                      )}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className="rounded-full border bg-muted px-2 py-0.5 font-heading text-[11px] font-semibold">
                        {m.cefr}
                      </span>
                      <span className="rounded-full border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {m.difficulty}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-stamp/25 px-2 py-0.5 text-[11px] font-semibold text-stamp-foreground">
                        <ZapIcon className="size-3" aria-hidden />+{m.xpReward} XP
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-heading text-lg leading-snug font-semibold">{m.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {m.objective}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium tabular-nums text-muted-foreground">
                      {m.current}/{m.target} {m.unit}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-semibold",
                        m.done ? "text-success" : "text-primary",
                      )}
                    >
                      {m.done ? "Completed" : "Launch"}
                      {!m.done && (
                        <ArrowRightIcon
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <div
                      className={cn(
                        "h-full origin-left rounded-full transition-[width] duration-500",
                        m.done ? "bg-success" : "bg-primary",
                      )}
                      style={{ width: `${Math.max(pct, m.done ? 100 : 4)}%` }}
                    />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
