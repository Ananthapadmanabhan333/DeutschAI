"use client";

import { Button } from "@deutschai/ui/button";
import {
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Maximize2Icon,
  Minimize2Icon,
  RotateCwIcon,
  Volume2Icon,
  XCircleIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import type { Word } from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const ARTICLES = ["der", "die", "das"] as const;

function speakGerman(text: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

/**
 * Tactile 3D-Flip Vocabulary Flashcard & Article Trainer:
 * Works directly on live vocabulary items from FastAPI, supports `der/die/das` article
 * testing, plural reveal, German audio playback, keyboard controls (Space / Left / Right),
 * and a Distraction-Free Focus Mode.
 */
export function VocabFlashcardDeck({ words }: { words: Word[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [articleGuess, setArticleGuess] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const safeIndex = words.length > 0 ? index % words.length : 0;
  const word = words[safeIndex];

  const step = useCallback(
    (delta: number) => {
      if (words.length === 0) return;
      setIndex((i) => (i + delta + words.length) % words.length);
      setFlipped(false);
      setArticleGuess(null);
    },
    [words.length],
  );

  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
      else if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusMode, step]);

  if (!word) return null;

  const hasArticle = Boolean(word.article && ARTICLES.includes(word.article as (typeof ARTICLES)[number]));
  const articleCorrect = articleGuess !== null && articleGuess === word.article;

  const deckBody = (
    <div
      className={cn(
        "aaa-surface relative overflow-hidden rounded-3xl p-5 sm:p-6",
        focusMode && "mx-auto w-full max-w-2xl",
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-stamp uppercase">
            3D Interactive Deck · Article &amp; Plural Trainer
          </p>
          <p className="text-xs text-[#DCE7DB]/80 tabular-nums">
            Card {safeIndex + 1} of {words.length} · Click card to flip
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => speakGerman(word.article ? `${word.article} ${word.lemma}` : word.lemma)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 text-xs font-medium text-[#F7F2E9] transition-colors hover:border-stamp hover:bg-white/15"
          >
            <Volume2Icon className="size-3.5 text-stamp" aria-hidden />
            Listen
          </button>
          <button
            type="button"
            onClick={() => setFocusMode((f) => !f)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-stamp/40 bg-stamp/15 px-3 text-xs font-semibold text-stamp transition-colors hover:bg-stamp/25"
          >
            {focusMode ? (
              <>
                <Minimize2Icon className="size-3.5" aria-hidden />
                Exit Focus
              </>
            ) : (
              <>
                <Maximize2Icon className="size-3.5" aria-hidden />
                Focus Mode
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3D Flip Card Stage */}
      <div className="perspective-1000 mx-auto max-w-xl">
        <div
          role="button"
          tabIndex={0}
          aria-pressed={flipped}
          aria-label={`Flashcard for ${word.lemma}. Activate to flip.`}
          onClick={() => setFlipped((f) => !f)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setFlipped((f) => !f);
            }
          }}
          className={cn(
            "preserve-3d relative min-h-60 w-full cursor-pointer transition-transform duration-500",
            flipped && "rotate-y-180",
          )}
        >
          {/* Front Face */}
          <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-stamp/30 bg-[#F7F2E9] p-6 text-center text-[#173C30] shadow-raised">
            <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-secondary-foreground">
              {word.cefr_level} · {word.part_of_speech}
            </span>
            <p lang="de" className="mt-4 font-heading text-3xl font-semibold sm:text-4xl">
              {hasArticle && articleGuess === null ? `___ ${word.lemma}` : word.article ? `${word.article} ${word.lemma}` : word.lemma}
            </p>

            {hasArticle && (
              <div
                className="mt-4 flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {ARTICLES.map((art) => {
                  const picked = articleGuess === art;
                  const isRight = art === word.article;
                  return (
                    <button
                      key={art}
                      type="button"
                      onClick={() => {
                        setArticleGuess(art);
                        playCue(isRight ? "correct" : "error");
                      }}
                      className={cn(
                        "rounded-full border px-3.5 py-1 text-xs font-semibold transition-all",
                        articleGuess === null
                          ? "border-primary/25 bg-white text-primary hover:border-primary hover:bg-secondary/60"
                          : isRight
                            ? "border-success bg-success text-white"
                            : picked
                              ? "border-destructive bg-destructive text-white"
                              : "border-border bg-white/50 text-muted-foreground",
                      )}
                    >
                      {art}
                    </button>
                  );
                })}
              </div>
            )}

            {articleGuess !== null && (
              <p
                className={cn(
                  "mt-2 inline-flex items-center gap-1 text-xs font-semibold",
                  articleCorrect ? "text-success" : "text-destructive",
                )}
              >
                {articleCorrect ? (
                  <CheckCircle2Icon className="size-3.5" aria-hidden />
                ) : (
                  <XCircleIcon className="size-3.5" aria-hidden />
                )}
                {articleCorrect ? "Richtig!" : `Correct article: ${word.article} ${word.lemma}`}
              </p>
            )}

            <span className="mt-5 inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
              <RotateCwIcon className="size-3" aria-hidden />
              Tap to reveal meaning, plural &amp; example
            </span>
          </div>

          {/* Back Face */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col items-center justify-center rounded-2xl border border-stamp/40 bg-[#173C30] p-6 text-center text-[#F7F2E9] shadow-raised">
            <p className="text-xs font-semibold tracking-wider text-stamp uppercase">
              English Meaning
            </p>
            <p className="mt-1 font-heading text-3xl font-semibold">{word.translations.en}</p>
            {word.plural && (
              <p lang="de" className="mt-2 rounded-full bg-white/10 px-3 py-0.5 text-xs text-[#DCE7DB]">
                Plural: die {word.plural}
              </p>
            )}
            {word.example_de && (
              <div className="mt-4 max-w-md rounded-xl border border-white/12 bg-black/20 p-3 text-xs">
                <p lang="de" className="font-medium italic text-[#F7F2E9]">
                  “{word.example_de}”
                </p>
                {word.example_translations.en && (
                  <p className="mt-1 text-[#DCE7DB]/80">{word.example_translations.en}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Deck Controls */}
      <div className="mt-4 flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => step(-1)}
          className="rounded-full border-white/20 bg-white/6 text-[#F7F2E9] hover:bg-white/14"
        >
          <ChevronLeftIcon className="size-4" aria-hidden />
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          variant="stamp"
          onClick={() => setFlipped((f) => !f)}
          className="rounded-full px-5"
        >
          <RotateCwIcon className="size-3.5" aria-hidden />
          {flipped ? "Show German" : "Flip Card"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => step(1)}
          className="rounded-full border-white/20 bg-white/6 text-[#F7F2E9] hover:bg-white/14"
        >
          Next
          <ChevronRightIcon className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );

  if (focusMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Distraction-free vocabulary focus mode"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#081712]/95 p-4 backdrop-blur-xl"
      >
        {deckBody}
      </div>
    );
  }

  return deckBody;
}
