"use client";

import { SparklesIcon } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

interface WordSlot {
  id: string;
  text: string;
  role: string;
  slot: "vorfeld" | "v2" | "mittelfeld" | "end";
}

interface ClauseMode {
  id: "v2" | "inversion" | "modal" | "nebensatz";
  labelDe: string;
  labelEn: string;
  level: string;
  rule: string;
  english: string;
  tokens: readonly WordSlot[];
}

const MODES: readonly ClauseMode[] = [
  {
    id: "v2",
    labelDe: "Hauptsatz (V2)",
    labelEn: "Main clause",
    level: "A1",
    rule: "The conjugated verb always locks into Position 2 (Linke Satzklammer).",
    english: "I learn German every morning in Berlin.",
    tokens: [
      { id: "ich", text: "Ich", role: "Subject · Pos 1", slot: "vorfeld" },
      { id: "lerne", text: "lerne", role: "Verb · Pos 2", slot: "v2" },
      { id: "morgen", text: "jeden Morgen", role: "Time · Mittelfeld", slot: "mittelfeld" },
      { id: "ort", text: "in Berlin", role: "Place · Mittelfeld", slot: "mittelfeld" },
      { id: "obj", text: "Deutsch.", role: "Object", slot: "mittelfeld" },
    ],
  },
  {
    id: "inversion",
    labelDe: "Inversion (Vorfeld)",
    labelEn: "Time first",
    level: "A1–A2",
    rule: "Move time to Position 1 — the verb stays locked in Position 2 and the subject shifts right behind it.",
    english: "Every morning I learn German in Berlin.",
    tokens: [
      { id: "morgen", text: "Jeden Morgen", role: "Time · Pos 1", slot: "vorfeld" },
      { id: "lerne", text: "lerne", role: "Verb · Pos 2", slot: "v2" },
      { id: "ich", text: "ich", role: "Subject · Pos 3", slot: "mittelfeld" },
      { id: "ort", text: "in Berlin", role: "Place · Mittelfeld", slot: "mittelfeld" },
      { id: "obj", text: "Deutsch.", role: "Object", slot: "mittelfeld" },
    ],
  },
  {
    id: "modal",
    labelDe: "Satzklammer (Modal)",
    labelEn: "Verb bracket",
    level: "A2–B1",
    rule: "A modal verb takes Position 2 and pushes the main infinitive to the very end, forming the German sentence bracket.",
    english: "I want to learn German in Berlin every morning.",
    tokens: [
      { id: "ich", text: "Ich", role: "Subject · Pos 1", slot: "vorfeld" },
      { id: "will", text: "möchte", role: "Modal · Pos 2", slot: "v2" },
      { id: "morgen", text: "jeden Morgen", role: "Time · Mittelfeld", slot: "mittelfeld" },
      { id: "ort", text: "in Berlin", role: "Place · Mittelfeld", slot: "mittelfeld" },
      { id: "obj", text: "Deutsch", role: "Object", slot: "mittelfeld" },
      { id: "inf", text: "lernen.", role: "Infinitive · End", slot: "end" },
    ],
  },
  {
    id: "nebensatz",
    labelDe: "Nebensatz (weil)",
    labelEn: "Subordinate clause",
    level: "B1–C1",
    rule: "Subordinating conjunctions (weil, dass, obwohl) push the conjugated verb all the way to the final position.",
    english: "… because I want to work in Berlin.",
    tokens: [
      { id: "weil", text: "… weil", role: "Connector", slot: "vorfeld" },
      { id: "ich", text: "ich", role: "Subject", slot: "mittelfeld" },
      { id: "ort", text: "in Berlin", role: "Place", slot: "mittelfeld" },
      { id: "arbeiten", text: "arbeiten", role: "Infinitive", slot: "mittelfeld" },
      { id: "will", text: "möchte.", role: "Conjugated Verb · End", slot: "end" },
    ],
  },
];

const SLOT_STYLE: Record<WordSlot["slot"], string> = {
  vorfeld: "border-primary/35 bg-secondary/70 text-secondary-foreground",
  v2: "border-stamp bg-stamp text-stamp-foreground shadow-raised ring-2 ring-stamp/35",
  mittelfeld: "border-border bg-card text-foreground",
  end: "border-terracotta bg-terracotta text-terracotta-foreground shadow-raised ring-2 ring-terracotta/30",
};

/**
 * Interactive German Sentence Architecture (Satzklammer) visualiser for Grammar Academy.
 * Demonstrates how German locks the conjugated verb in Position 2 or kicks it to the end.
 */
export function SentenceBracketLab() {
  const [activeId, setActiveId] = useState<ClauseMode["id"]>("v2");
  const mode = MODES.find((m) => m.id === activeId) ?? MODES[0]!;

  return (
    <section
      aria-labelledby="satzklammer-heading"
      className="mb-8 overflow-hidden rounded-3xl border bg-sidebar p-5 text-sidebar-foreground shadow-raised sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stamp/40 bg-stamp/15 px-3 py-0.5 text-xs font-medium text-stamp">
            <SparklesIcon className="size-3.5" aria-hidden />
            Interactive German Sentence Architecture
          </span>
          <h2 id="satzklammer-heading" className="mt-2 font-heading text-2xl font-semibold">
            See how German word order moves
          </h2>
        </div>
        <span className="rounded-full border border-sidebar-border bg-sidebar-accent/70 px-3 py-1 text-xs font-medium text-sidebar-muted-foreground">
          V2 · Satzklammer · Nebensatz
        </span>
      </div>

      {/* Mode switcher */}
      <div
        role="group"
        aria-label="German clause patterns"
        className="mt-4 flex flex-wrap gap-2"
      >
        {MODES.map((m) => {
          const active = m.id === activeId;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={active}
              onClick={() => setActiveId(m.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all",
                active
                  ? "border-stamp bg-stamp text-stamp-foreground shadow-sm"
                  : "border-sidebar-border bg-sidebar-accent/40 text-sidebar-foreground/85 hover:bg-sidebar-accent",
              )}
            >
              <span lang="de">{m.labelDe}</span>
              <span className="ml-1.5 opacity-75">· {m.level}</span>
            </button>
          );
        })}
      </div>

      {/* Animated sentence bracket stage */}
      <div
        key={mode.id}
        className="mt-5 rounded-2xl border border-sidebar-border/80 bg-background/95 p-4 text-foreground motion-safe:animate-enter sm:p-5"
      >
        <div className="flex flex-wrap items-stretch gap-2.5">
          {mode.tokens.map((token) => (
            <div
              key={`${mode.id}-${token.id}`}
              className={cn(
                "flex flex-col justify-between rounded-xl border px-3.5 py-2.5 transition-transform duration-200 hover:-translate-y-0.5",
                SLOT_STYLE[token.slot],
              )}
            >
              <span lang="de" className="font-heading text-lg leading-tight font-semibold">
                {token.text}
              </span>
              <span className="mt-1 text-[11px] font-medium opacity-80">{token.role}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t pt-3 text-sm">
          <p className="font-medium text-foreground">{mode.rule}</p>
          <p className="text-xs italic text-muted-foreground">&ldquo;{mode.english}&rdquo;</p>
        </div>
      </div>
    </section>
  );
}
