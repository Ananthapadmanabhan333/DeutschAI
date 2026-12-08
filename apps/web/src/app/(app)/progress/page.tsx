"use client";

import { examLabel, formatDate, mistakeCategoryLabels } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ChartColumnIcon,
  CheckIcon,
  MinusIcon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";

import { StudioHeader } from "@/components/app-shell/studio-header";

const ProgressGlobePanel = dynamic(
  () => import("@/components/universe/progress-globe-panel").then((m) => m.ProgressGlobePanel),
  { ssr: false, loading: () => <Skeleton className="mb-8 h-[420px] rounded-3xl" /> },
);
import { ProgressOverview } from "@/components/progress/overview";
import { Recommendations } from "@/components/insights/recommendations";
import { ExamTrend } from "@/components/progress/exam-trend";
import { MistakeTrends } from "@/components/progress/mistake-trends";
import { WeekCard } from "@/components/progress/week-card";
import {
  useInsights,
  useMotivation,
  type LearnerInsights,
  type MasteryOut,
} from "@/lib/api/queries";
import { cn } from "@/lib/utils";

const STATUS: Record<MasteryOut["status"], { label: string; bar: string; text: string }> = {
  needs_work: { label: "Needs work", bar: "bg-warning", text: "text-warning" },
  developing: { label: "Developing", bar: "bg-primary/60", text: "text-primary" },
  secure: { label: "Secure", bar: "bg-success", text: "text-success" },
  not_enough_evidence: {
    label: "Not enough answers yet",
    bar: "bg-muted",
    text: "text-muted-foreground",
  },
};

export default function ProgressPage() {
  const insights = useInsights();
  return (
    <>
      <StudioHeader
        icon={ChartColumnIcon}
        title="Your progress"
        description="What DeutschAI knows about your German and what to do next, built only from checked results: your exercise and practice answers, word reviews and lessons."
      />
      <ProgressGlobePanel />
      {insights.data && (
        <div className="mb-12">
          <ProgressOverview data={insights.data} />
        </div>
      )}
      <div className="space-y-12">
        <section aria-labelledby="next-heading" className="max-w-3xl space-y-3">
          <h2 id="next-heading" className="text-2xl font-semibold">
            Next for you
          </h2>
          <Recommendations />
        </section>
        <WeekCard />
        <MistakeTrends />
        <ExamTrend />
        {insights.isPending ? (
          <Skeleton className="h-96 max-w-3xl" />
        ) : insights.isError ? (
          <ErrorState
            title="Your progress didn't load"
            error={insights.error}
            onRetry={() => void insights.refetch()}
          />
        ) : (
          <Model data={insights.data} />
        )}
      </div>
    </>
  );
}

function Model({ data }: { data: LearnerInsights }) {
  const streak = useMotivation().data?.streak.current;
  const recent = data.accuracy_last_30_days;
  const before = data.accuracy_previous_30_days;
  return (
    <>
      <section aria-labelledby="forecast-heading" className="max-w-3xl space-y-3">
        <h2 id="forecast-heading" className="text-2xl font-semibold">
          Your goal
        </h2>
        <Forecast data={data} />
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            [
              "Streak",
              streak === undefined ? "–" : `${streak} ${streak === 1 ? "day" : "days"}`,
              "Days in a row with your goal met",
            ],
            ["Lessons done", data.activity.lessons_completed],
            [
              "Accuracy, 30 days",
              recent.percent === null ? "–" : `${recent.percent}%`,
              recent.answers ? `${recent.correct} of ${recent.answers}` : "No answers yet",
            ],
            [
              "The 30 days before",
              before.percent === null ? "–" : `${before.percent}%`,
              before.answers ? `${before.correct} of ${before.answers}` : "No answers",
            ],
          ].map(([label, value, hint]) => (
            <div key={String(label)} className="rounded-2xl border bg-card px-5 py-4 shadow-card">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-heading text-2xl font-semibold">{value}</dd>
              {hint && <dd className="text-xs text-muted-foreground">{hint}</dd>}
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="topics-heading" className="max-w-3xl space-y-3">
        <div className="space-y-1">
          <h2 id="topics-heading" className="text-2xl font-semibold">
            Grammar topics
          </h2>
          <p className="text-sm text-muted-foreground">
            Estimated from your answers; recent answers count more. Three answers are needed before
            a topic gets an estimate.
          </p>
        </div>
        {data.topics.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No grammar answers yet. A topic appears here once you have answered exercises that
            practise it; vocabulary drills count towards words and kinds of mistakes instead.
          </p>
        ) : (
          <ul className="divide-y rounded-2xl border bg-card shadow-card">
            {data.topics.map((topic) => (
              <MasteryRow key={topic.key} item={topic} practise={data.practice_personalised} />
            ))}
          </ul>
        )}
      </section>

      {(data.skills ?? []).length > 0 && (
        <section aria-labelledby="skills-heading" className="max-w-3xl space-y-3">
          <div className="space-y-1">
            <h2 id="skills-heading" className="text-2xl font-semibold">
              Skills
            </h2>
            <p className="text-sm text-muted-foreground">
              From the exercises you answered, by the skill each one practises.
            </p>
          </div>
          <ul className="divide-y rounded-2xl border bg-card shadow-card">
            {(data.skills ?? []).map((skill) => (
              <MasteryRow key={skill.key} item={skill} practise={false} />
            ))}
          </ul>
        </section>
      )}

      {data.categories.length > 0 && (
        <section aria-labelledby="categories-heading" className="max-w-3xl space-y-3">
          <h2 id="categories-heading" className="text-2xl font-semibold">
            Kinds of mistakes
          </h2>
          <ul className="divide-y rounded-2xl border bg-card shadow-card">
            {data.categories.map((category) => (
              <MasteryRow
                key={category.key}
                item={category}
                practise={false}
                note={
                  data.unresolved_mistakes[category.key]
                    ? `${data.unresolved_mistakes[category.key]} open in your mistakes list`
                    : undefined
                }
              />
            ))}
          </ul>
          <Link
            href="/mistakes"
            className="inline-flex min-h-6 items-center text-sm text-primary underline-offset-4 hover:underline"
          >
            Go through your mistakes
          </Link>
        </section>
      )}

      <section aria-labelledby="words-heading" className="max-w-3xl space-y-3">
        <h2 id="words-heading" className="text-2xl font-semibold">
          Words
        </h2>
        <p className="text-sm text-muted-foreground">
          {data.words.counts.strong ?? 0} remembered well, {data.words.counts.learning ?? 0} being
          learned, {data.words.counts.weak ?? 0} keep slipping, {data.words.counts.new ?? 0} not
          reviewed yet.
        </p>
        {data.words.weak.length > 0 && (
          <ul id="weak-words" className="divide-y rounded-2xl border bg-card shadow-card">
            {data.words.weak.map((word) => (
              <li
                key={word.vocabulary_item_id}
                className="flex flex-wrap justify-between gap-2 px-4 py-2.5"
              >
                <span>
                  <span lang="de" className="font-medium">
                    {word.article ? `${word.article} ` : ""}
                    {word.lemma}
                  </span>
                  {word.translation && (
                    <span className="text-muted-foreground">, {word.translation}</span>
                  )}
                </span>
                <span className="text-sm text-muted-foreground">{word.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="ai-heading"
        className="max-w-3xl space-y-2 rounded-2xl border border-dashed p-5"
      >
        <h2 id="ai-heading" className="flex items-center gap-2 text-base font-semibold">
          <SparklesIcon className="size-4" aria-hidden />
          Noticed by AI feedback
        </h2>
        <p className="text-sm text-muted-foreground">{data.ai_observations.note}</p>
        {Object.keys(data.ai_observations.categories).length === 0 ? (
          <p className="text-sm">Nothing in the last 30 days.</p>
        ) : (
          <ul className="flex flex-wrap gap-2 text-sm">
            {Object.entries(data.ai_observations.categories).map(([category, count]) => (
              <li key={category} className="rounded-full border px-3 py-1">
                {mistakeCategoryLabels[category] ?? category}: {count}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="max-w-3xl text-xs text-muted-foreground">{data.evidence_note}</p>
    </>
  );
}

function Forecast({ data }: { data: LearnerInsights }) {
  const f = data.forecast;
  const exam = examLabel(data.goals.target_exam);
  return (
    <div className="space-y-2 rounded-2xl border bg-card p-5 shadow-card">
      <p className="font-medium">
        {f.status === "done"
          ? `Every lesson up to ${f.target_level} is done`
          : f.status === "forecast" && f.expected_date
            ? `${f.target_level} lessons done by about ${formatDate(f.expected_date)}`
            : `${f.remaining_lessons} published ${f.remaining_lessons === 1 ? "lesson" : "lessons"} to go up to ${f.target_level}`}
      </p>
      <p className="text-sm text-muted-foreground">{f.explanation}</p>
      {f.status === "forecast" && f.earliest_date && f.latest_date && (
        <p className="text-sm text-muted-foreground">
          Likely range: {formatDate(f.earliest_date)} to {formatDate(f.latest_date)}.
        </p>
      )}
      {f.exam_date && f.on_track_for_exam !== null && (
        <p
          className={cn(
            "text-sm font-medium",
            f.on_track_for_exam ? "text-success" : "text-warning",
          )}
        >
          {f.on_track_for_exam
            ? `On track for ${exam ?? "your exam"} on ${formatDate(f.exam_date)}.`
            : `Behind for ${exam ?? "your exam"} on ${formatDate(f.exam_date)}.`}
        </p>
      )}
      {!data.goals.current_level && (
        <p className="text-sm">
          <Link href="/settings" className="text-primary underline-offset-4 hover:underline">
            Set your level and goal
          </Link>{" "}
          for a forecast that fits you.
        </p>
      )}
    </div>
  );
}

function MasteryRow({
  item,
  practise,
  note,
}: {
  item: MasteryOut;
  practise: boolean;
  note?: string;
}) {
  const status = STATUS[item.status];
  const estimate = item.estimate_percent;
  const canPractise =
    practise &&
    item.href !== null &&
    (item.status === "needs_work" || item.status === "developing");
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-medium">
          {item.href ? (
            <Link href={item.href} className="hover:underline">
              {item.title}
            </Link>
          ) : (
            item.title
          )}
        </p>
        <p className={cn("text-sm font-medium", status.text)}>
          {status.label}
          {estimate !== null && <span className="text-foreground">, {estimate}%</span>}
          {item.trend_points !== null && item.trend_points !== 0 && (
            <span className="ml-2 inline-flex items-center gap-0.5 text-muted-foreground">
              {item.trend_points > 0 ? (
                <TrendingUpIcon className="size-3.5" aria-hidden />
              ) : (
                <TrendingDownIcon className="size-3.5" aria-hidden />
              )}
              {item.trend_points > 0 ? "+" : ""}
              {item.trend_points} in 2 weeks
            </span>
          )}
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
        <div
          className={cn("h-full rounded-full", status.bar)}
          style={{ width: `${estimate ?? 0}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span>{item.explanation}</span>
        </span>
        <span
          className="flex items-center gap-1"
          aria-label={`Latest answers: ${item.recent.map((r) => (r ? "right" : "wrong")).join(", ")}`}
        >
          {item.recent.map((right, index) =>
            right ? (
              <CheckIcon key={index} className="size-3.5 text-success" aria-hidden />
            ) : (
              <XIcon key={index} className="size-3.5 text-destructive" aria-hidden />
            ),
          )}
          {item.recent.length === 0 && <MinusIcon className="size-3.5" aria-hidden />}
        </span>
      </div>
      {(note || canPractise) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {note ? <span className="text-sm text-muted-foreground">{note}</span> : <span />}
          {canPractise && (
            <Button asChild size="sm" variant="outline">
              <Link href={`/practice?topic=${item.key}`}>
                Practise<span className="sr-only"> {item.title}</span>
              </Link>
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
