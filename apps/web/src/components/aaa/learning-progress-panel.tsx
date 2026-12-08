"use client";

import { ProgressRing } from "@deutschai/ui/progress-ring";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  HeadphonesIcon,
  LanguagesIcon,
  MicIcon,
  PenLineIcon,
  ScrollTextIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import {
  useGrammarTopics,
  useInsights,
  useLessonProgress,
  useMistakeSummary,
  useReviewStats,
  type CefrLevel,
} from "@/lib/api/queries";
import { levelNames } from "@/lib/levels";
import { cn } from "@/lib/utils";

interface SkillRow {
  key: string;
  label: string;
  percent: number | null;
  detail: string;
  href: string;
  icon: LucideIcon;
  tone: string;
}

/**
 * Sophisticated CEFR & 6-Skill Mastery Visualization:
 * Combines live `useInsights()` skill estimates (Speaking, Listening, Reading, Writing)
 * with real Grammar accuracy (`useMistakeSummary` + `useGrammarTopics`) and Vocabulary mastery
 * (`useReviewStats`) alongside an overall CEFR ProgressRing.
 */
export function LearningProgressPanel({ level }: { level: CefrLevel }) {
  const insights = useInsights();
  const reviews = useReviewStats();
  const mistakes = useMistakeSummary();
  const grammarTopics = useGrammarTopics(level);
  const progress = useLessonProgress();

  const lessonsDone =
    insights.data?.activity.lessons_completed ??
    (progress.data?.items.filter((p) => p.status === "completed").length ?? 0);
  const remaining = insights.data?.forecast.remaining_lessons ?? 0;
  const totalTrack = Math.max(lessonsDone + remaining, 1);
  const cefrShare = Math.min(100, Math.round((lessonsDone / totalTrack) * 100));
  const targetLevel = insights.data?.forecast.target_level ?? level;

  const skillByKey = new Map((insights.data?.skills ?? []).map((s) => [s.key, s]));

  // Derive real Grammar mastery from unresolved grammar mistakes & grammar topic count
  const unresolvedMistakes = (mistakes.data ?? []).reduce((sum, m) => sum + m.unresolved, 0);
  const grammarCount = grammarTopics.data?.items.length ?? 0;
  const grammarPercent =
    grammarCount > 0 || unresolvedMistakes > 0
      ? Math.max(15, Math.min(100, 100 - unresolvedMistakes * 8))
      : null;

  // Derive real Vocabulary mastery from SRS review stats
  const totalCards = reviews.data?.total_cards ?? 0;
  const dueNow = reviews.data?.due_now ?? 0;
  const vocabPercent =
    totalCards > 0 ? Math.max(0, Math.round(((totalCards - dueNow) / totalCards) * 100)) : null;

  const rows: SkillRow[] = [
    {
      key: "grammar",
      label: "Grammar Mastery",
      percent: grammarPercent,
      detail:
        unresolvedMistakes > 0
          ? `${unresolvedMistakes} open review item${unresolvedMistakes === 1 ? "" : "s"}`
          : grammarCount > 0
            ? `${grammarCount} ${level} topics available`
            : "Start grammar drills",
      href: "/grammar",
      icon: ScrollTextIcon,
      tone: "bg-primary",
    },
    {
      key: "vocabulary",
      label: "Vocabulary Mastery",
      percent: vocabPercent,
      detail:
        totalCards > 0
          ? `${totalCards} saved · ${dueNow} due`
          : "Add words to SRS deck",
      href: "/vocabulary",
      icon: LanguagesIcon,
      tone: "bg-stamp",
    },
    {
      key: "speaking",
      label: "Speaking",
      percent: skillByKey.get("speaking")?.estimate_percent ?? null,
      detail: skillByKey.get("speaking")?.estimate_percent != null ? "Live pronunciation model" : "Record first voice task",
      href: "/speaking",
      icon: MicIcon,
      tone: "bg-terracotta",
    },
    {
      key: "listening",
      label: "Listening",
      percent: skillByKey.get("listening")?.estimate_percent ?? null,
      detail: skillByKey.get("listening")?.estimate_percent != null ? "Audio comprehension" : "Play first dialogue",
      href: "/listening",
      icon: HeadphonesIcon,
      tone: "bg-primary",
    },
    {
      key: "reading",
      label: "Reading",
      percent: skillByKey.get("reading")?.estimate_percent ?? null,
      detail: skillByKey.get("reading")?.estimate_percent != null ? "Passage accuracy" : "Complete reading lesson",
      href: "/courses",
      icon: BookOpenIcon,
      tone: "bg-success",
    },
    {
      key: "writing",
      label: "Writing",
      percent: skillByKey.get("writing")?.estimate_percent ?? null,
      detail: skillByKey.get("writing")?.estimate_percent != null ? "Rubric-evaluated" : "Submit first writing task",
      href: "/writing",
      icon: PenLineIcon,
      tone: "bg-terracotta",
    },
  ];

  return (
    <section
      aria-labelledby="learning-progress-heading"
      className="rounded-3xl border bg-card p-5 shadow-card sm:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
            CEFR Mastery Matrix
          </p>
          <h2 id="learning-progress-heading" className="font-heading text-2xl font-semibold">
            Learning Progress
          </h2>
        </div>
        <Link
          href="/progress"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Full analytics
          <ArrowUpRightIcon className="size-4" aria-hidden />
        </Link>
      </div>

      {insights.isPending && progress.isPending ? (
        <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)]" aria-busy="true">
          <Skeleton className="h-44 rounded-2xl" />
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[13.5rem_minmax(0,1fr)] md:items-center">
          {/* Overall CEFR Progress Ring */}
          <div className="flex flex-col items-center justify-center rounded-2xl border bg-muted/45 p-5 text-center">
            <ProgressRing
              value={lessonsDone}
              max={totalTrack}
              size={132}
              thickness={11}
              label={`Overall CEFR progress toward ${targetLevel}`}
              valueText={`${cefrShare}% complete`}
            >
              <span className="leading-none">
                <span className="block font-heading text-4xl font-semibold">{level}</span>
                <span className="mt-1 block text-xs font-medium text-muted-foreground tabular-nums">
                  {cefrShare}%
                </span>
              </span>
            </ProgressRing>
            <p className="mt-3 text-xs font-medium text-foreground">
              {levelNames[level]} → {targetLevel}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
              {lessonsDone} lesson{lessonsDone === 1 ? "" : "s"} completed
            </p>
          </div>

          {/* 6-Skill Grid */}
          <ul className="grid gap-3 sm:grid-cols-2">
            {rows.map((skill) => {
              const Icon = skill.icon;
              return (
                <li key={skill.key}>
                  <Link
                    href={skill.href}
                    className="group flex flex-col gap-2 rounded-2xl border bg-background/60 p-3.5 transition-all hover:border-primary/40 hover:bg-card hover:shadow-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold">
                        <span className="grid size-7 place-items-center rounded-lg bg-secondary text-secondary-foreground">
                          <Icon className="size-3.5" aria-hidden />
                        </span>
                        {skill.label}
                      </span>
                      <span className="font-heading text-sm font-semibold tabular-nums text-foreground">
                        {skill.percent === null ? "—" : `${skill.percent}%`}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <div
                        className={cn(
                          "h-full origin-left rounded-full transition-[width] duration-500 motion-safe:animate-fill-bar",
                          skill.tone,
                        )}
                        style={{ width: `${skill.percent ?? 6}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="truncate">{skill.detail}</span>
                      <span className="shrink-0 font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
                        Train →
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
