"use client";

import { BookOpenIcon, BotIcon, ChevronRightIcon, ClipboardCheckIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { LandmarkShowcase } from "@/components/brand/landmark-showcase";
import { LogoMark } from "@/components/brand/logo";
import { PhotoPanel } from "@/components/brand/photo-panel";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface PhraseCard {
  article: "der" | "die" | "das";
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  translation: string;
  context: string;
}

const PHRASES: readonly PhraseCard[] = [
  {
    article: "der",
    word: "Termin",
    phonetic: "/tɛʁˈmiːn/",
    meaning: "appointment",
    example: "Ich habe am Montag einen Termin beim Bürgeramt.",
    translation: "I have an appointment at the citizens' office on Monday.",
    context: "A1 · Everyday",
  },
  {
    article: "die",
    word: "Anerkennung",
    phonetic: "/ˈanʔɛɐ̯ˌkɛnʊŋ/",
    meaning: "recognition",
    example: "Die Anerkennung meines Abschlusses dauert einige Wochen.",
    translation: "Recognition of my degree takes a few weeks.",
    context: "Work & Care",
  },
  {
    article: "das",
    word: "Gespräch",
    phonetic: "/ɡəˈʃpʁɛːç/",
    meaning: "conversation",
    example: "Vielen Dank für das freundliche Gespräch.",
    translation: "Thank you for the friendly conversation.",
    context: "A2 · Speaking",
  },
  {
    article: "die",
    word: "Prüfung",
    phonetic: "/ˈpʁyːfʊŋ/",
    meaning: "exam",
    example: "Ich bereite mich auf die Goethe-Prüfung vor.",
    translation: "I am preparing for the Goethe exam.",
    context: "Goethe & telc",
  },
];

const HIGHLIGHTS = [
  { icon: BookOpenIcon, label: "A1 & A2 courses" },
  { icon: BotIcon, label: "AI tutor" },
  { icon: ClipboardCheckIcon, label: "Mock exams" },
] as const;

/**
 * The left editorial stage of the auth folio: Berlin Cathedral photography wrapped in a deep
 * emerald atmospheric scrim, an interactive "Wort des Moments" phrase card, and DeutschAI's
 * calm credentials strip. Respects `prefers-reduced-motion`.
 */
export function AuthEditorialPanel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % PHRASES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [paused]);

  const phrase = PHRASES[index] ?? PHRASES[0];

  return (
    <aside
      aria-label="DeutschAI preview"
      className="relative m-3 hidden min-h-[38rem] flex-col justify-between overflow-hidden rounded-[1.5rem] bg-sidebar text-sidebar-foreground lg:flex"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Live 3D Berliner Dom & River Spree showcase (instant architectural diorama fallback) */}
      <LandmarkShowcase variant="cathedral" className="absolute inset-0 size-full">
        <PhotoPanel
          photo="auth"
          priority
          decorative
          sizes="520px"
          className="size-full"
        />
      </LandmarkShowcase>

      {/* Deep emerald atmospheric scrim + subtle warm gold horizon glow */}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-sidebar/65 via-sidebar/30 to-sidebar/95"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 82% 16%, color-mix(in srgb, var(--stamp) 18%, transparent), transparent 48%)",
        }}
        aria-hidden
      />
      {/* Delicate bookplate inner frame */}
      <div
        className="pointer-events-none absolute inset-3.5 rounded-[1.125rem] border border-sidebar-foreground/12"
        aria-hidden
      />

      {/* Top metadata bar */}
      <div className="relative z-10 flex items-center justify-between px-7 pt-7">
        <div className="inline-flex items-center gap-2 rounded-full border border-sidebar-foreground/15 bg-sidebar/70 px-3 py-1.5 backdrop-blur-md">
          <LogoMark className="size-4" />
          <span className="text-xs font-medium tracking-wide text-sidebar-foreground">
            A1 &amp; A2 · Goethe &amp; telc
          </span>
        </div>
        <span className="text-xs tracking-wide text-sidebar-muted-foreground">
          Berliner Dom · Spree
        </span>
      </div>

      {/* Interactive German word card + editorial statement */}
      <div className="relative z-10 space-y-6 px-7 pb-7">
        <div className="rounded-2xl border border-sidebar-border/90 bg-sidebar/82 p-5 shadow-raised backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-[0.12em] text-stamp uppercase">
              Wort des Moments
            </span>
            <span className="rounded-full bg-sidebar-accent px-2.5 py-0.5 text-[11px] font-medium text-sidebar-muted-foreground">
              {phrase.context}
            </span>
          </div>

          <div key={phrase.word} className="mt-3.5 motion-safe:animate-enter">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <span
                lang="de"
                className="rounded-md border border-stamp/35 bg-stamp/15 px-2 py-0.5 text-xs font-semibold tracking-wide text-stamp"
              >
                {phrase.article}
              </span>
              <span
                lang="de"
                className="font-heading text-2xl leading-none font-semibold text-sidebar-foreground"
              >
                {phrase.word}
              </span>
              <span className="text-xs text-sidebar-muted-foreground">{phrase.phonetic}</span>
            </div>
            <p className="mt-1.5 text-sm font-medium text-sidebar-foreground/90">
              {phrase.meaning}
            </p>
            <div className="mt-3.5 border-l-2 border-stamp/70 pl-3">
              <p lang="de" className="text-sm leading-relaxed text-sidebar-foreground">
                {phrase.example}
              </p>
              <p className="mt-0.5 text-xs text-sidebar-muted-foreground">{phrase.translation}</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-sidebar-border/70 pt-3">
            <div
              className="flex items-center gap-1.5"
              role="group"
              aria-label="Sample German words"
            >
              {PHRASES.map((item, i) => {
                const active = i === index;
                return (
                  <button
                    key={item.word}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${item.article} ${item.word}`}
                    onClick={() => setIndex(i)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring",
                      active
                        ? "w-6 bg-stamp"
                        : "w-1.5 bg-sidebar-foreground/30 hover:bg-sidebar-foreground/55",
                    )}
                  />
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setIndex((current) => (current + 1) % PHRASES.length)}
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-sidebar-muted-foreground transition-colors hover:text-sidebar-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring"
            >
              Next word
              <ChevronRightIcon className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>

        {/* Bottom editorial signature */}
        <div className="space-y-4">
          <div>
            <p className="font-heading text-[1.7rem] leading-[1.18] font-semibold text-sidebar-foreground">
              German that stays with you.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-sidebar-muted-foreground">
              Structured courses, server-checked exercises, an AI tutor that explains every mistake,
              and timed mock exams.
            </p>
          </div>

          <ul
            aria-label="Included in DeutschAI"
            className="grid grid-cols-3 gap-2 border-t border-sidebar-border/80 pt-4"
          >
            {HIGHLIGHTS.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground/90"
              >
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar-accent text-stamp">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <span className="leading-tight">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </aside>
  );
}
