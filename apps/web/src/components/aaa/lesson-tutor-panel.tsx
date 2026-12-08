"use client";

import { Button } from "@deutschai/ui/button";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import {
  BookOpenIcon,
  BotIcon,
  LanguagesIcon,
  ScrollTextIcon,
  SendIcon,
  SparklesIcon,
  TargetIcon,
  Volume2Icon,
} from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { AnswerView, tutorErrorMessage } from "@/components/tutor/answer-view";
import { runTool, type Lesson, type ToolResult } from "@/lib/api/queries";
import { cn } from "@/lib/utils";

type DockTab = "tutor" | "vocab" | "grammar";

function speakDe(text: string) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = 0.92;
  window.speechSynthesis.speak(u);
}

/**
 * Right-hand Context-Aware Lesson Dock:
 * Gives learners instant access to the live FastAPI AI Tutor (`runTool`), lesson vocabulary
 * with German pronunciation, and grammar tips without leaving the lesson flow.
 */
export function LessonTutorPanel({ lesson }: { lesson: Lesson }) {
  const [tab, setTab] = useState<DockTab>("tutor");
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [result, setResult] = useState<ToolResult | null>(null);

  const suggestions = [
    `Explain the key grammar in "${lesson.title}"`,
    lesson.vocabulary[0]
      ? `Give me 2 examples using "${lesson.vocabulary[0].article ? `${lesson.vocabulary[0].article} ` : ""}${lesson.vocabulary[0].lemma}"`
      : "Give me 3 practice sentences for this lesson",
    "What common mistakes should I avoid here?",
  ];

  async function askTutor(prompt: string) {
    const trimmed = prompt.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await runTool(
        {
          tool: "grammar",
          question: `[Lesson: ${lesson.title} (${lesson.cefr_level})] ${trimmed}`,
        },
        conversationId,
      );
      setConversationId(res.answer.conversation_id);
      setResult(res);
      setQuestion("");
    } catch (e) {
      setError(tutorErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void askTutor(question);
  }

  return (
    <aside
      aria-label="Lesson assistant and notes"
      className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-card xl:sticky xl:top-20"
    >
      {/* Emerald Header */}
      <div className="bg-sidebar px-4 py-3 text-sidebar-foreground">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-stamp uppercase">
            <SparklesIcon className="size-3.5" aria-hidden />
            Study Companion
          </span>
          <span className="rounded-full border border-white/15 bg-white/8 px-2 py-0.5 font-heading text-[11px] font-semibold">
            {lesson.cefr_level}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Study companion tabs"
          className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl bg-black/20 p-1"
        >
          {(
            [
              { id: "tutor", label: "AI Tutor", icon: BotIcon },
              { id: "vocab", label: `Vocab (${lesson.vocabulary.length})`, icon: LanguagesIcon },
              { id: "grammar", label: "Tips", icon: ScrollTextIcon },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors",
                  active
                    ? "bg-stamp text-[#102B23]"
                    : "text-[#DCE7DB]/80 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-h-[34rem] overflow-y-auto p-4">
        {tab === "tutor" && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ask your CEFR-aware AI Tutor about any phrase, article or grammar rule in this lesson.
            </p>

            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={busy}
                  onClick={() => void askTutor(s)}
                  className="rounded-xl border bg-muted/60 px-2.5 py-1.5 text-left text-[11px] font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60"
                >
                  {s}
                </button>
              ))}
            </div>

            <form onSubmit={onSubmit} className="space-y-2">
              <Textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Ask about a rule, case, or sentence…"
                aria-label="Ask the AI Tutor about this lesson"
                className="min-h-16 resize-none text-sm"
              />
              <Button type="submit" size="sm" disabled={busy || !question.trim()} className="w-full rounded-full">
                {busy ? <Spinner className="size-4" /> : <SendIcon className="size-3.5" aria-hidden />}
                {busy ? "Thinking…" : "Ask AI Tutor"}
              </Button>
            </form>

            {error && (
              <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive">
                {error}
              </p>
            )}

            {result && (
              <div className="rounded-xl border bg-background p-3 text-sm">
                <AnswerView answer={result.answer} />
              </div>
            )}

            <div className="border-t pt-3">
              <Link
                href="/tutor"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
              >
                <BotIcon className="size-3.5" aria-hidden />
                Open full AI Tutor Studio →
              </Link>
            </div>
          </div>
        )}

        {tab === "vocab" && (
          <div className="space-y-2.5">
            {lesson.vocabulary.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No standalone vocabulary cards attached to this lesson.
              </p>
            ) : (
              lesson.vocabulary.map((w) => (
                <div
                  key={w.id}
                  className="flex items-start justify-between gap-2 rounded-xl border bg-background/70 p-3"
                >
                  <div className="min-w-0">
                    <p lang="de" className="font-heading text-base font-semibold">
                      {w.article && (
                        <span className="mr-1 font-sans text-xs font-semibold text-terracotta">
                          {w.article}
                        </span>
                      )}
                      {w.lemma}
                    </p>
                    <p className="text-xs text-muted-foreground">{w.translations.en}</p>
                    {w.plural && (
                      <p lang="de" className="mt-0.5 text-[11px] text-muted-foreground">
                        Pl.: die {w.plural}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakDe(w.article ? `${w.article} ${w.lemma}` : w.lemma)}
                    aria-label={`Pronounce ${w.lemma}`}
                    className="grid size-8 shrink-0 place-items-center rounded-full border bg-card text-primary transition-colors hover:bg-secondary"
                  >
                    <Volume2Icon className="size-4" aria-hidden />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "grammar" && (
          <div className="space-y-3">
            {lesson.objective && (
              <div className="rounded-xl border bg-secondary/45 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <TargetIcon className="size-3.5" aria-hidden />
                  Lernziel (Objective)
                </p>
                <p className="mt-1 text-xs leading-relaxed text-foreground">{lesson.objective}</p>
              </div>
            )}

            {lesson.grammar_topics.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Grammar in this lesson</p>
                {lesson.grammar_topics.map((g) => (
                  <Link
                    key={g.id}
                    href={`/grammar/${g.id}`}
                    className="block rounded-xl border bg-background/70 p-3 transition-colors hover:border-primary/40 hover:bg-accent/50"
                  >
                    <p className="font-heading text-sm font-semibold">{g.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {g.summary.en}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border bg-background/70 p-3 text-xs text-muted-foreground">
                <BookOpenIcon className="mb-1.5 size-4 text-primary" aria-hidden />
                Use the AI Tutor tab to ask about any verb position, case ending, or sentence
                pattern in this lesson.
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
