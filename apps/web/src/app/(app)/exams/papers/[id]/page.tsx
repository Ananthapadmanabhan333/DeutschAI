"use client";

import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { ArrowLeftIcon, ClockIcon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell/page-header";
import { ExamNotice } from "@/components/exams/exam-notice";
import { TASK_NAMES, points } from "@/components/exams/labels";
import { startExamAttempt, useExamBlueprints, useExamPapers, useExamPlan } from "@/lib/api/queries";

export default function PaperPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const papers = useExamPapers();
  const blueprints = useExamBlueprints();
  const plan = useExamPlan();
  const [starting, setStarting] = useState<string | null>(null);
  const paper = papers.data?.find((p) => p.id === id);
  const blueprint = blueprints.data?.find((b) => b.id === paper?.blueprint_id);
  const focus =
    plan.data?.blueprint_id === blueprint?.id && plan.data?.focus_modules.length
      ? plan.data.focus_modules
      : null;

  async function start(key: string, body: Parameters<typeof startExamAttempt>[0]) {
    setStarting(key);
    try {
      const attempt = await startExamAttempt(body);
      router.push(`/exams/attempts/${attempt.id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setStarting(null);
    }
  }

  if (papers.isPending || blueprints.isPending) return <Skeleton className="h-64" />;
  if (papers.isError || blueprints.isError)
    return (
      <ErrorState error={papers.error ?? blueprints.error} onRetry={() => void papers.refetch()} />
    );
  if (!paper || !blueprint)
    return (
      <p>
        This paper isn&apos;t available.{" "}
        <Link href="/exams" className="text-primary underline-offset-4 hover:underline">
          Back to Exams
        </Link>
      </p>
    );

  const mockModules = focus ?? blueprint.modules.map((m) => m.key);
  const mockMinutes = blueprint.blocks
    .filter((b) => b.modules.some((m) => mockModules.includes(m)))
    .reduce((sum, b) => sum + b.minutes, 0);

  return (
    <>
      <Link
        href="/exams"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> Exams
      </Link>
      <PageHeader
        title={paper.title}
        description={`An original DeutschAI paper in the ${blueprint.short_name} format. Its texts and items are not from any official exam.`}
      />
      <ExamNotice className="mb-8 max-w-prose" />
      <div className="space-y-10">
        <section
          aria-labelledby="mock-heading"
          className="space-y-3 rounded-2xl border bg-card p-6 shadow-card"
        >
          <h2 id="mock-heading" className="text-lg font-semibold">
            Timed mock exam
          </h2>
          <ul className="max-w-prose list-disc space-y-1 pl-5 text-sm">
            <li>
              {focus
                ? `Your plan focuses on ${focus.join(", ")}: the mock includes only those (${mockMinutes} minutes).`
                : `All ${blueprint.blocks.length} timed parts, ${mockMinutes} minutes in all, in the exam's order.`}
            </li>
            <li>
              Each part&apos;s clock starts when you start it and keeps running if you close the
              page; when it ends, the part is handed in with what you saved.
            </li>
            <li>Listening texts play as often as in the exam, without pausing or skipping back.</li>
            <li>Speaking needs your microphone and your consent to voice processing.</li>
            {paper.synthetic_voices && (
              <li>The listening texts are read by computer-generated voices, not by people.</li>
            )}
            {paper.mocks_taken > 0 && (
              <li>
                You have taken this paper before. A repeat is good practice but doesn&apos;t count
                for your readiness, because you have seen the items.
              </li>
            )}
          </ul>
          <Button
            type="button"
            disabled={starting !== null}
            onClick={() =>
              void start("mock", {
                paper_id: paper.id,
                mode: "mock",
                modules: focus ?? undefined,
              })
            }
          >
            {starting === "mock" ? <Spinner label="Starting" /> : <ClockIcon aria-hidden />}
            Start the mock exam
          </Button>
        </section>

        <section aria-labelledby="practice-heading" className="space-y-4">
          <div className="space-y-1">
            <h2 id="practice-heading" className="text-2xl font-semibold">
              Practise one part
            </h2>
            <p className="max-w-prose text-sm text-muted-foreground">
              No timer and no play limit. When you check your answers you see the right ones, why,
              and the transcripts.
            </p>
          </div>
          {blueprint.modules.map((m) => (
            <div key={m.key} className="space-y-2">
              <h3 className="font-semibold">{m.title}</h3>
              <ul className="grid gap-2 sm:grid-cols-2">
                {m.parts.map((p) => (
                  <li
                    key={p.key}
                    id={`practice-${m.key}-${p.key}`}
                    className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-5 shadow-card target:border-primary"
                  >
                    <div className="space-y-1">
                      <p className="font-medium">
                        {p.title}
                        {paper.practised_parts.includes(`${m.key}.${p.key}`) && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            practised
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">{p.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.task === "writing" || p.task === "speaking"
                          ? TASK_NAMES[p.task]
                          : `${p.items} items`}
                        , {points(p.max_points)} points
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="self-start"
                      disabled={starting !== null}
                      aria-label={`Practise ${m.title} ${p.title}`}
                      onClick={() =>
                        void start(`${m.key}.${p.key}`, {
                          paper_id: paper.id,
                          mode: "practice",
                          module_key: m.key,
                          part_key: p.key,
                        })
                      }
                    >
                      {starting === `${m.key}.${p.key}` && <Spinner label="Starting" />}
                      Practise
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
