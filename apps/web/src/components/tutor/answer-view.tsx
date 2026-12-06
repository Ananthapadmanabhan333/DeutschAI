"use client";

import { ApiError } from "@deutschai/api-client";
import { Badge } from "@deutschai/ui/badge";
import { errorMessage } from "@deutschai/ui/error-state";
import { BadgeCheckIcon, SparklesIcon } from "lucide-react";

import type { TutorMessage } from "@/lib/api/queries";

import { CorrectionView } from "./correction-view";
import { ReportButton } from "./report-button";
import { ExampleList, ExerciseSetView, PracticeList } from "./practice";

/** Says plainly that a message was written by AI and can be wrong, and lets the learner
 * report it when ``report`` says what it is. */
export function AiNote({
  model,
  report,
}: {
  model?: string | null;
  report?: { feature: "tutor" | "writing" | "speaking"; sourceId: string };
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <SparklesIcon className="size-3" aria-hidden />
        AI-generated, can contain mistakes
        {model ? <span className="sr-only">, by {model}</span> : null}
      </p>
      {report && <ReportButton feature={report.feature} sourceId={report.sourceId} />}
    </div>
  );
}

/** What went wrong with a tutor request, in words that say what to do next. */
export function tutorErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "ai_not_configured":
      case "ai_unavailable":
      case "ai_paused":
        return "The tutor isn't available right now. Try again later.";
      case "ai_rate_limited":
        return `You're sending requests quickly. ${error.message}`;
      case "ai_daily_limit_reached":
        return "You've used today's tutor allowance. It resets at midnight UTC.";
      case "ai_content_blocked":
        return "The tutor can't answer this. Try rephrasing it.";
      case "ai_stream_interrupted":
      case "ai_empty_answer":
        return "The answer was interrupted. Send your message again.";
      case "tutor_graded_question":
        return error.message;
    }
  }
  return errorMessage(error);
}

/** The structured answer of a tool, by kind. */
export function AnswerView({ answer, request }: { answer: TutorMessage; request?: TutorMessage }) {
  if (answer.correction) {
    return <CorrectionView original={request?.content ?? ""} correction={answer.correction} />;
  }
  if (answer.grammar) {
    const g = answer.grammar;
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold" lang="de">
            {g.topic}
          </h3>
          <p>{g.summary}</p>
        </div>
        <ol className="space-y-3">
          {g.rules.map((rule, index) => (
            <li key={index} className="space-y-1 border-l-2 border-primary/40 pl-3">
              <p className="text-sm">{rule.rule}</p>
              <p className="text-sm">
                <span lang="de" className="font-medium">
                  {rule.example.german}
                </span>
                <span className="block text-muted-foreground">{rule.example.translation}</span>
              </p>
            </li>
          ))}
        </ol>
        {g.common_mistakes.length > 0 && (
          <section className="space-y-1">
            <h4 className="text-sm font-semibold">Common mistakes</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {g.common_mistakes.map((mistake, index) => (
                <li key={index}>{mistake}</li>
              ))}
            </ul>
          </section>
        )}
        <PracticeList items={g.exercises} />
      </div>
    );
  }
  if (answer.translation) {
    const t = answer.translation;
    const toGerman = request?.options?.direction === "to_german";
    return (
      <div className="space-y-3">
        <p className="text-lg font-medium" lang={toGerman ? "de" : undefined}>
          {t.translation}
        </p>
        {t.alternatives.length > 0 && (
          <section className="space-y-1">
            <h4 className="text-sm font-semibold">Also possible</h4>
            <ul className="space-y-1 text-sm" lang={toGerman ? "de" : undefined}>
              {t.alternatives.map((alternative, index) => (
                <li key={index}>{alternative}</li>
              ))}
            </ul>
          </section>
        )}
        {t.notes.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {t.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (answer.word && !answer.word.recognised) {
    // The tutor gives no meaning for a word it doesn't know rather than invent one.
    const w = answer.word;
    const verified = w.verified[0];
    return (
      <div className="space-y-3">
        <h3 className="text-2xl font-semibold" lang="de">
          {w.lemma}
        </h3>
        <p>The tutor doesn’t recognise this word, so it gives no meaning for it.</p>
        {w.suggestion ? (
          <p>
            Did you mean{" "}
            <span lang="de" className="font-medium">
              {w.suggestion}
            </span>
            ?
          </p>
        ) : null}
        {verified ? (
          <p className="flex items-center gap-1.5 text-sm text-primary">
            <BadgeCheckIcon className="size-4" aria-hidden />
            <span>
              <span lang="de">
                {verified.article ? `${verified.article} ` : ""}
                {verified.lemma}
              </span>{" "}
              is in the reviewed DeutschAI word list ({verified.cefr_level})
              {verified.translations.en ? `: ${verified.translations.en}` : ""}
            </span>
          </p>
        ) : null}
        {w.notes.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {w.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (answer.word) {
    const w = answer.word;
    const verified = w.verified[0];
    const disagrees = verified && verified.article && w.article && verified.article !== w.article;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="text-2xl font-semibold" lang="de">
            {(verified?.article ?? w.article) ? `${verified?.article ?? w.article} ` : ""}
            {w.lemma}
          </h3>
          <span className="text-sm text-muted-foreground">
            {w.part_of_speech}
            {(verified?.plural ?? w.plural) ? `, plural ${verified?.plural ?? w.plural}` : ""}
          </span>
        </div>
        {verified ? (
          <p className="flex items-center gap-1.5 text-sm text-primary">
            <BadgeCheckIcon className="size-4" aria-hidden />
            In the reviewed DeutschAI word list ({verified.cefr_level})
            {verified.translations.en ? `: ${verified.translations.en}` : ""}
          </p>
        ) : null}
        {disagrees ? (
          <p className="text-sm text-destructive">
            The AI suggested “{w.article}”, but the reviewed word list says “{verified.article}”.
            The reviewed entry is shown above.
          </p>
        ) : null}
        <ul className="list-disc space-y-1 pl-5">
          {w.meanings.map((meaning, index) => (
            <li key={index}>{meaning}</li>
          ))}
        </ul>
        <ExampleList examples={w.examples} />
        {w.notes.length > 0 && (
          <ul className="space-y-1 text-sm text-muted-foreground">
            {w.notes.map((note, index) => (
              <li key={index}>{note}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (answer.sentences) {
    const s = answer.sentences;
    return (
      <div className="space-y-3">
        <ol className="space-y-3">
          {s.sentences.map((sentence, index) => (
            <li key={index} className="space-y-1">
              <p lang="de" className="text-lg font-medium">
                {sentence.german}
              </p>
              <p className="text-sm text-muted-foreground">{sentence.translation}</p>
              <p className="text-sm">{sentence.note}</p>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted-foreground">{s.explanation}</p>
      </div>
    );
  }
  if (answer.exercises) {
    return <ExerciseSetView topic={answer.exercises.topic} items={answer.exercises.items} />;
  }
  return <p>{answer.content}</p>;
}

export const TOOL_LABELS: Record<string, string> = {
  correction: "Correction",
  grammar: "Grammar",
  translation: "Translation",
  word: "Word",
  sentences: "Say it in German",
  exercises: "Practice",
};

export function KindBadge({ kind }: { kind: string }) {
  return (
    <Badge variant="secondary" className="font-normal">
      {TOOL_LABELS[kind] ?? kind}
    </Badge>
  );
}
