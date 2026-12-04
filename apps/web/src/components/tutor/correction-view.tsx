"use client";

import { mistakeCategoryLabels, wordDiff } from "@deutschai/domain";
import { CheckCircle2Icon } from "lucide-react";

import type { Correction } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

import { ExampleList, PracticeList } from "./practice";

/**
 * The learner's sentence marked like a teacher's pen: removed words struck through in red,
 * corrections in green. Screen readers hear "removed" and "added" before each change.
 */
export function MarkedSentence({
  original,
  corrected,
  className,
}: {
  original: string;
  corrected: string;
  className?: string;
}) {
  return (
    <p className={cn("leading-relaxed", className)} lang="de">
      {wordDiff(original, corrected).map((segment, index) => {
        const space = index > 0 ? " " : "";
        if (segment.kind === "same")
          return (
            <span key={index}>
              {space}
              {segment.text}
            </span>
          );
        if (segment.kind === "removed")
          return (
            <span key={index}>
              {space}
              <del className="text-destructive decoration-destructive/70 decoration-2">
                <span className="sr-only">removed: </span>
                {segment.text}
              </del>
            </span>
          );
        return (
          <span key={index}>
            {space}
            <ins className="rounded-sm bg-success/12 px-0.5 font-medium text-success no-underline">
              <span className="sr-only">added: </span>
              {segment.text}
            </ins>
          </span>
        );
      })}
    </p>
  );
}

/** Structured feedback on one sentence: what changed, why, examples and practice. */
export function CorrectionView({
  original,
  correction,
  showPractice = true,
  showSentence = true,
}: {
  original: string;
  correction: Correction;
  showPractice?: boolean;
  /** False when the marked sentence is already shown, as in a conversation. */
  showSentence?: boolean;
}) {
  if (correction.is_correct) {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-2 font-medium text-success">
          <CheckCircle2Icon className="size-4" aria-hidden />
          Correct German
        </p>
        <p className="text-sm text-muted-foreground">{correction.explanation}</p>
        {showPractice && <ExampleList examples={correction.examples} />}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {showSentence && (
        <MarkedSentence original={original} corrected={correction.corrected} className="text-lg" />
      )}
      <ol className="space-y-3">
        {correction.errors.map((error, index) => (
          <li key={index} className="space-y-1 border-l-2 border-destructive/50 pl-3">
            <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="font-medium text-muted-foreground">
                {mistakeCategoryLabels[error.category] ?? error.category}
              </span>
              <span lang="de">
                <span className="text-destructive line-through">{error.wrong}</span>
                <span aria-hidden> → </span>
                <span className="sr-only"> should be </span>
                <span className="font-medium text-success">{error.right}</span>
              </span>
            </p>
            <p className="text-sm">{error.explanation}</p>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">{correction.explanation}</p>
      {showPractice && (
        <>
          <ExampleList examples={correction.examples} />
          <PracticeList items={correction.exercises} />
        </>
      )}
    </div>
  );
}
