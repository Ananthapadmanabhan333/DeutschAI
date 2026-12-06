"use client";

import { formatRelative } from "@deutschai/domain";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { MessagesSquareIcon, MicIcon } from "lucide-react";
import Link from "next/link";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { ConsentPanel } from "@/components/speech/consent-panel";
import {
  type SentenceSet,
  useSentenceSets,
  useSpeakingTasks,
  useSpeechConsent,
  useSpeechHistory,
  useSpeechProgress,
} from "@/lib/api/queries";

export default function SpeakingPage() {
  const consent = useSpeechConsent();
  const sets = useSentenceSets();
  const tasks = useSpeakingTasks();
  const given = consent.data?.processing ?? false;
  return (
    <>
      <StudioHeader
        icon={MicIcon}
        title="Speaking Lab"
        description="Practise speaking with AI feedback: read and repeat sentences for difficult German sounds, answer speaking tasks out loud, and see how clearly you are understood."
      />
      {consent.isPending ? (
        <Skeleton className="h-40 max-w-prose" />
      ) : consent.isError ? (
        <ErrorState error={consent.error} onRetry={() => void consent.refetch()} />
      ) : (
        !given && (
          <div className="mb-10">
            <ConsentPanel consent={consent.data} />
          </div>
        )
      )}
      <div className="space-y-12">
        <SetSection
          id="pronunciation"
          title="Pronunciation"
          intro="Read a sentence aloud. Each set practises a sound that is hard for many learners."
          sets={sets.data?.filter((s) => s.kind === "pronunciation")}
          loading={sets.isPending}
        />
        <SetSection
          id="repeat"
          title="Repeat after me"
          intro="Listen to a sentence and repeat it at the same speed and melody."
          sets={sets.data?.filter((s) => s.kind === "repeat")}
          loading={sets.isPending}
        />
        <section aria-labelledby="tasks-heading" className="space-y-4">
          <div className="space-y-1">
            <h2 id="tasks-heading" className="text-2xl font-semibold">
              Speaking tasks
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              Answer out loud, as in a speaking exam. You get a transcript, your speed and pauses,
              and AI feedback on content, grammar and vocabulary.
            </p>
          </div>
          {tasks.isPending ? (
            <Skeleton className="h-32" />
          ) : tasks.isError ? (
            <ErrorState error={tasks.error} onRetry={() => void tasks.refetch()} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tasks.data.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/speaking/tasks/${t.id}`}
                    className="flex h-full flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
                  >
                    <span className="text-xs font-medium text-muted-foreground">
                      {t.level}, up to {duration(t.max_seconds)}
                    </span>
                    <span className="font-heading text-lg font-semibold">{t.title}</span>
                    <span lang="de" className="text-sm text-muted-foreground">
                      {t.prompt_de}
                    </span>
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href="/tutor"
                  className="flex h-full flex-col gap-1.5 rounded-2xl border border-dashed bg-card p-5 transition-colors hover:border-input"
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <MessagesSquareIcon className="size-3.5" aria-hidden /> Conversation
                  </span>
                  <span className="font-semibold">Speak in a role play</span>
                  <span className="text-sm text-muted-foreground">
                    In the tutor&apos;s role plays, use the microphone button to speak your message,
                    and listen to the replies.
                  </span>
                </Link>
              </li>
            </ul>
          )}
        </section>
        <ProgressSection />
        {given && consent.data && <ConsentPanel consent={consent.data} />}
        {sets.data && sets.data.every((s) => !s.reviewed) && (
          <p className="max-w-prose text-xs text-muted-foreground">
            The sentences and tasks are original DeutschAI material that a German teacher
            hasn&apos;t reviewed yet.
          </p>
        )}
      </div>
    </>
  );
}

function SetSection({
  id,
  title,
  intro,
  sets,
  loading,
}: {
  id: string;
  title: string;
  intro: string;
  sets?: SentenceSet[];
  loading: boolean;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="space-y-4">
      <div className="space-y-1">
        <h2 id={`${id}-heading`} className="text-2xl font-semibold">
          {title}
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">{intro}</p>
      </div>
      {loading ? (
        <Skeleton className="h-32" />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(sets ?? []).map((s) => (
            <li key={s.id}>
              <Link
                href={`/speaking/sets/${s.id}`}
                className="flex h-full flex-col gap-1.5 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
              >
                <span className="text-xs font-medium text-muted-foreground">
                  {s.level}, {s.sentences.length} sentences
                </span>
                <span lang="de" className="font-heading text-lg font-semibold">
                  {s.title}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ProgressSection() {
  const progress = useSpeechProgress();
  const history = useSpeechHistory();
  const p = progress.data;
  const items = history.data?.items ?? [];
  return (
    <section aria-labelledby="progress-heading" className="max-w-3xl space-y-4">
      <h2 id="progress-heading" className="text-2xl font-semibold">
        Your speaking
      </h2>
      {progress.isPending ? (
        <Skeleton className="h-24" />
      ) : progress.isError ? (
        <ErrorState error={progress.error} onRetry={() => void progress.refetch()} />
      ) : p && p.attempts > 0 ? (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Recordings, last 8 weeks" value={String(p.attempts)} />
            <Stat
              label="Average clarity"
              value={p.clarity_avg !== null ? `${p.clarity_avg}%` : "–"}
            />
            <Stat
              label="Average speed"
              value={p.words_per_minute_avg !== null ? `${p.words_per_minute_avg} wpm` : "–"}
            />
            <Stat
              label="Speaking today"
              value={`${Math.ceil(p.seconds_today / 60)} of ${Math.round(p.daily_limit_seconds / 60)} min`}
            />
          </dl>
          {p.hardest_words.length > 0 && (
            <p className="text-sm">
              <span className="text-muted-foreground">Words often not heard clearly: </span>
              <span lang="de">{p.hardest_words.map((w) => w.word).join(", ")}</span>
            </p>
          )}
          <p className="text-xs text-muted-foreground">{p.note}</p>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <MicIcon className="size-4" aria-hidden /> Your recordings and progress will appear here.
        </p>
      )}
      {items.length > 0 && (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((a) => (
            <li key={a.id}>
              <Link
                href={`/speaking/attempts/${a.id}`}
                className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 hover:bg-accent/50"
              >
                <span className="font-medium">{a.title}</span>
                <span className="text-sm text-muted-foreground">
                  {a.outcome !== "scored"
                    ? "Not scored"
                    : a.clarity_percent !== null
                      ? `${a.clarity_percent}% clear`
                      : a.words_per_minute !== null
                        ? `${a.words_per_minute} wpm`
                        : "Answer"}
                  , {formatRelative(a.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** 60 → "1 minute", 90 → "1½ minutes", 45 → "45 seconds". */
function duration(seconds: number) {
  if (seconds % 60 === 0) return `${seconds / 60} minute${seconds === 60 ? "" : "s"}`;
  if (seconds > 60 && seconds % 30 === 0) return `${Math.floor(seconds / 60)}½ minutes`;
  return `${seconds} seconds`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card px-5 py-4 shadow-card">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
