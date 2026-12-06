"use client";

import { Alert, AlertDescription, AlertTitle } from "@deutschai/ui/alert";
import { Button } from "@deutschai/ui/button";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Label } from "@deutschai/ui/label";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  can,
  useExamBlueprints,
  useItem,
  useMe,
  useUpdate,
  type ExamBlueprint,
  type ExamPaper,
} from "@/lib/admin-api";

type Body = ExamPaper["body"];

export default function ExamPaperPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const paper = useItem<ExamPaper>("exam-papers", id);
  const blueprints = useExamBlueprints();
  if (paper.isPending) return <Skeleton className="h-96" />;
  if (paper.isError)
    return (
      <ErrorState
        title="This paper didn't load"
        error={paper.error}
        onRetry={() => void paper.refetch()}
      />
    );
  const p = paper.data;
  const blueprint = blueprints.data?.find((b) => p.blueprint.startsWith(`${b.id}@`));
  const editable = can(me, "content:write") && p.status === "draft";
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/exams" className="underline-offset-4 hover:underline">
            Exam papers · {p.blueprint_name ?? p.blueprint}
          </Link>
        }
        title={p.title}
        actions={<StatusBadge status={p.status} submittedAt={p.submitted_at} />}
      />
      <LifecycleActions
        type="exam-papers"
        item={p}
        label={`"${p.title}"`}
        onDeleted={() => router.replace("/exams")}
      />
      {p.review_note && (
        <p className="mt-2 text-sm text-muted-foreground">Review note: {p.review_note}</p>
      )}
      {p.status === "draft" && p.publish_blockers.length > 0 && (
        <Alert className="mt-6">
          <AlertTitle>Before this can be published</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-5">
              {p.publish_blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      <p className="mt-6 max-w-prose text-sm text-muted-foreground">
        Review checklist: every text and item is original (not taken from official papers), the
        German is correct for {p.cefr_level}, each answer is right and its explanation clear, and
        the listening recordings match their scripts.
      </p>
      <PaperView body={p.body} blueprint={blueprint} />
      {editable && <BodyEditor paper={p} />}
    </>
  );
}

function PaperView({ body, blueprint }: { body: Body; blueprint: ExamBlueprint | undefined }) {
  return (
    <div className="mt-8 space-y-10">
      {(body.modules ?? []).map((module) => {
        const spec = blueprint?.modules.find((m) => m.key === module.key);
        return (
          <section key={module.key} aria-labelledby={`module-${module.key}`} className="space-y-6">
            <h2 id={`module-${module.key}`} className="text-xl font-semibold">
              {spec?.title ?? module.key}
            </h2>
            {(module.parts ?? []).map((part) => {
              const partSpec = spec?.parts.find((x) => x.key === part.key);
              return (
                <div
                  key={part.key}
                  className="space-y-3 rounded-2xl border bg-card p-5 shadow-card"
                >
                  <h3 className="font-semibold">
                    {partSpec?.title ?? part.key}
                    {partSpec && (
                      <span className="ml-2 text-sm font-normal text-muted-foreground">
                        {partSpec.description}
                      </span>
                    )}
                  </h3>
                  <p lang="de">{part.instructions}</p>
                  {(part.texts ?? []).length > 0 && (
                    <div className="grid gap-2 md:grid-cols-2">
                      {(part.texts ?? []).map((t) => (
                        <div key={t.id} lang="de" className="rounded-md border p-3 text-sm">
                          <p className="text-xs text-muted-foreground">
                            {t.id}
                            {t.title ? ` · ${t.title}` : ""}
                          </p>
                          <p className="whitespace-pre-line">{t.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {(part.audio ?? []).length > 0 && (
                    <p className="text-sm">
                      Recordings:{" "}
                      {(part.audio ?? []).map((a, i) => (
                        <span key={a.id}>
                          {i > 0 && ", "}
                          <Link
                            href={`/audio/${a.asset_id}`}
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            {a.id}
                          </Link>
                        </span>
                      ))}
                    </p>
                  )}
                  {(part.items ?? []).length > 0 && (
                    <ol className="space-y-2 text-sm">
                      {(part.items ?? []).map((item) => (
                        <li key={item.id} className="space-y-0.5">
                          <p>
                            <span className="text-muted-foreground">{item.id}</span>{" "}
                            <span lang="de" className="font-medium">
                              {item.prompt}
                            </span>
                            {item.audio_id && (
                              <span className="text-muted-foreground">
                                {" "}
                                · plays {item.audio_id}
                              </span>
                            )}
                          </p>
                          {item.options && (
                            <p lang="de">
                              {item.options.map((o) => (
                                <span
                                  key={o.id}
                                  className={
                                    o.id === item.correct ? "font-semibold text-success" : ""
                                  }
                                >
                                  {o.id}) {o.text}
                                  {o.id === item.correct ? " ✓" : ""}{" "}
                                </span>
                              ))}
                            </p>
                          )}
                          {item.accepted && <p lang="de">Accepted: {item.accepted.join(" / ")}</p>}
                          {item.explanation && (
                            <p className="text-muted-foreground">{item.explanation}</p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                  {part.writing_task_id && (
                    <p className="text-sm">Writing task: {part.writing_task_id}</p>
                  )}
                  {part.speaking_task_id && (
                    <p className="text-sm">Speaking task: {part.speaking_task_id}</p>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** The paper's body as JSON, checked by the API on save. Papers are written as files in
 * backend/content/exams and imported; this is for corrections during review. */
function BodyEditor({ paper }: { paper: ExamPaper }) {
  const update = useUpdate<{ body: Body }, ExamPaper>("exam-papers", paper.id);
  const [text, setText] = useState(() => JSON.stringify(paper.body, null, 2));
  const [error, setError] = useState<string | null>(null);

  function save() {
    let body: Body;
    try {
      body = JSON.parse(text) as Body;
    } catch {
      setError("This isn't valid JSON. Check the brackets and quotes near your last change.");
      return;
    }
    setError(null);
    update.mutate(
      { body },
      {
        onSuccess: () => toast.success("Paper saved"),
        onError: (e) => setError(errorMessage(e)),
      },
    );
  }

  return (
    <section aria-labelledby="edit-title" className="mt-10 space-y-3">
      <h2 id="edit-title" className="text-xl font-semibold">
        Correct the paper
      </h2>
      <Label htmlFor="paper-body">Paper (JSON)</Label>
      <Textarea
        id="paper-body"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={18}
        spellCheck={false}
        className="font-mono text-xs"
        aria-describedby={error ? "paper-body-error" : undefined}
      />
      {error && (
        <p id="paper-body-error" className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      <Button type="button" onClick={save} disabled={update.isPending}>
        {update.isPending && <Spinner label="Saving" />}
        Save the paper
      </Button>
    </section>
  );
}
