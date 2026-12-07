"use client";

import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { Skeleton } from "@deutschai/ui/skeleton";
import {
  ArrowRightIcon,
  BookOpenIcon,
  CalendarCheck2Icon,
  CheckCircle2Icon,
  CheckIcon,
  ClipboardCopyIcon,
  DownloadIcon,
  FileTextIcon,
  GraduationCapIcon,
  HeadphonesIcon,
  LanguagesIcon,
  MessageSquareQuoteIcon,
  PenLineIcon,
  ScrollTextIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  XCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useGrammarTopics, useVocabulary, type CefrLevel } from "@/lib/api/queries";
import {
  LEVEL_STUDY_KITS,
  buildLevelStudyGuideMarkdown,
  type StudyLevel,
} from "@/lib/level-study-kits";
import { LEVEL_STUDY_EXTRAS } from "@/lib/level-study-readers";
import { cn } from "@/lib/utils";

type KitTab =
  "overview" | "exam" | "redemittel" | "reading" | "audio" | "grammar" | "vocabulary" | "plan";

const STUDY_LEVELS: readonly StudyLevel[] = ["A1", "A2", "B1", "B2", "C1"];

const KIT_TABS: { id: KitTab; label: string; icon: typeof BookOpenIcon }[] = [
  { id: "overview", label: "Syllabus & Can-Do", icon: BookOpenIcon },
  { id: "exam", label: "Exam Blueprint", icon: GraduationCapIcon },
  { id: "redemittel", label: "Phrasebank (Redemittel)", icon: MessageSquareQuoteIcon },
  { id: "reading", label: "Reading & Model Essay", icon: FileTextIcon },
  { id: "audio", label: "Audio & Pronunciation", icon: Volume2Icon },
  { id: "grammar", label: "Level Grammar", icon: ScrollTextIcon },
  { id: "vocabulary", label: "Level Vocabulary", icon: LanguagesIcon },
  { id: "plan", label: "4-Week Plan", icon: CalendarCheck2Icon },
];

export function LevelStudyKitPanel({
  level,
  allowLevelSwitch = false,
}: {
  level: CefrLevel;
  /** When true (e.g. on /courses), displays A1–C1 pills so learners can inspect any level's materials. */
  allowLevelSwitch?: boolean;
}) {
  const initialLevel: StudyLevel = level === "C2" ? "C1" : level;
  const [selectedLevel, setSelectedLevel] = useState<StudyLevel>(initialLevel);
  const activeLevel: StudyLevel = allowLevelSwitch ? selectedLevel : initialLevel;
  const [tab, setTab] = useState<KitTab>("overview");
  const [copiedPhrase, setCopiedPhrase] = useState<string | null>(null);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [speechRate, setSpeechRate] = useState<0.75 | 1>(1);
  const [showReadingTranslation, setShowReadingTranslation] = useState(false);
  const [showEssayTranslation, setShowEssayTranslation] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});

  const kit = LEVEL_STUDY_KITS[activeLevel];
  const extras = LEVEL_STUDY_EXTRAS[activeLevel];
  const grammar = useGrammarTopics(activeLevel);
  const vocab = useVocabulary({ level: activeLevel });

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speakGerman(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      toast.error("Browser speech playback is unavailable on this device.");
      return;
    }
    window.speechSynthesis.cancel();
    if (speakingText === text) {
      setSpeakingText(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "de-DE";
    utterance.rate = speechRate;
    const germanVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith("de"));
    if (germanVoice) utterance.voice = germanVoice;
    utterance.onend = () => setSpeakingText(null);
    utterance.onerror = () => setSpeakingText(null);
    setSpeakingText(text);
    window.speechSynthesis.speak(utterance);
  }

  const grammarItems = grammar.data?.items ?? [];
  const vocabItems = vocab.data?.pages.flatMap((p) => p.items) ?? [];

  function handleDownloadGuide() {
    const md = buildLevelStudyGuideMarkdown(
      kit,
      grammarItems.map((g) => g.title),
      vocabItems.map((v) => ({
        article: v.article ?? null,
        lemma: v.lemma,
        plural: v.plural ?? null,
        meaning: v.translations.en ?? "",
      })),
    );
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `DeutschAI-${activeLevel}-Complete-Study-Guide.md`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${activeLevel} Complete Study Guide`);
  }

  async function copyPhrase(phrase: string) {
    try {
      await navigator.clipboard.writeText(phrase);
      setCopiedPhrase(phrase);
      toast.success("Copied German phrase");
      window.setTimeout(() => setCopiedPhrase((p) => (p === phrase ? null : p)), 1800);
    } catch {
      toast.error("Could not access clipboard");
    }
  }

  return (
    <section
      aria-labelledby="level-study-kit-heading"
      className="mt-12 space-y-6 rounded-3xl border bg-card p-6 shadow-card sm:p-8"
    >
      {/* Header + Download CTA */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="font-heading text-xs font-semibold">{activeLevel} Study Kit</Badge>
            <span className="text-xs font-medium text-muted-foreground">
              {kit.studyHours} · {kit.targetVocab}
            </span>
          </div>
          <h2 id="level-study-kit-heading" className="text-2xl font-semibold">
            {activeLevel} Complete Study Materials
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{kit.summary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={handleDownloadGuide}
          >
            <DownloadIcon className="mr-1.5 size-4" aria-hidden />
            Download {activeLevel} Study Guide (.md)
          </Button>
          <Button asChild size="sm" className="rounded-full">
            <Link href="/exams">
              <GraduationCapIcon className="mr-1.5 size-4" aria-hidden />
              Practice Exams
            </Link>
          </Button>
        </div>
      </div>

      {/* Optional Level Switcher (on /courses) */}
      {allowLevelSwitch && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Choose study kit level"
        >
          <span className="mr-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Level:
          </span>
          {STUDY_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              aria-pressed={activeLevel === lvl}
              onClick={() => setSelectedLevel(lvl)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 font-heading text-sm font-semibold transition-colors",
                activeLevel === lvl
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {lvl}
            </button>
          ))}
        </div>
      )}

      {/* Study Material Tabs */}
      <div
        role="tablist"
        aria-label={`${activeLevel} study material sections`}
        className="flex flex-wrap gap-2"
      >
        {KIT_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                active
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              <span>{t.label}</span>
              {t.id === "grammar" && grammarItems.length > 0 && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                  {grammarItems.length}
                </span>
              )}
              {t.id === "vocabulary" && vocabItems.length > 0 && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px]">
                  {vocabItems.length}+
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Syllabus & Can-Do */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                { label: "Lesen (Reading)", text: kit.canDo.lesen, icon: BookOpenIcon },
                { label: "Hören (Listening)", text: kit.canDo.hoeren, icon: HeadphonesIcon },
                { label: "Schreiben (Writing)", text: kit.canDo.schreiben, icon: PenLineIcon },
                { label: "Sprechen (Speaking)", text: kit.canDo.sprechen, icon: SparklesIcon },
              ] as const
            ).map((skill) => {
              const Icon = skill.icon;
              return (
                <div key={skill.label} className="rounded-2xl border bg-background/70 p-4">
                  <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-primary">
                    <Icon className="size-3.5" aria-hidden />
                    <span>{skill.label}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{skill.text}</p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-3 rounded-2xl border bg-background/70 p-5">
              <h3 className="font-heading text-lg font-semibold">
                {activeLevel} Core Grammar Checklist
              </h3>
              <ul className="space-y-2 text-sm">
                {kit.coreGrammarChecklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-background/70 p-5">
              <div className="space-y-3">
                <h3 className="font-heading text-lg font-semibold">Certifications &amp; Tools</h3>
                <div className="space-y-1.5 text-xs">
                  <p className="font-semibold text-muted-foreground uppercase">Recognised exams</p>
                  <div className="flex flex-wrap gap-1.5">
                    {kit.exams.map((ex) => (
                      <Badge key={ex} variant="outline">
                        {ex}
                      </Badge>
                    ))}
                  </div>
                  <p className="pt-2 text-muted-foreground">
                    <strong>Pass target:</strong> {kit.passMark}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-3">
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href="/lab">Der·Die·Das &amp; Verb Lab</Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href="/listening">Listening Studio</Link>
                </Button>
                <Button asChild size="sm" variant="outline" className="rounded-full">
                  <Link href="/tutor">GraphRAG Tutor</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Exam Blueprint */}
      {tab === "exam" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Target certifications: <strong>{kit.exams.join(" · ")}</strong> — Pass threshold:{" "}
            <strong>{kit.passMark}</strong>.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            {kit.examBlueprint.map((part) => (
              <article
                key={part.module}
                className="flex flex-col justify-between gap-3 rounded-2xl border bg-background/70 p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-xl font-semibold">{part.module}</h3>
                    <div className="flex gap-1.5 text-xs">
                      <Badge variant="outline">{part.duration}</Badge>
                      <Badge>{part.weight}</Badge>
                    </div>
                  </div>
                  <p className="text-sm text-foreground/90">{part.tasks}</p>
                </div>
                <p className="rounded-xl bg-stamp/15 px-3.5 py-2.5 text-xs text-foreground">
                  <strong>Exam strategy:</strong> {part.tip}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Speaking & Writing Phrasebank (Redemittel) */}
      {tab === "redemittel" && (
        <div className="space-y-5">
          {kit.redemittel.map((group) => (
            <div key={group.category} className="space-y-2.5">
              <h3 className="font-heading text-lg font-semibold">{group.category}</h3>
              <ul className="grid gap-2.5 md:grid-cols-2">
                {group.phrases.map((phrase) => {
                  const isCopied = copiedPhrase === phrase.de;
                  return (
                    <li
                      key={phrase.de}
                      className="flex items-start justify-between gap-3 rounded-2xl border bg-background/70 p-3.5"
                    >
                      <div className="min-w-0">
                        <p lang="de" className="font-medium text-foreground">
                          {phrase.de}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{phrase.en}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakGerman(phrase.de)}
                          aria-label={`Listen in German: ${phrase.de}`}
                          className="rounded-full border p-2 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          {speakingText === phrase.de ? (
                            <SquareIcon className="size-3.5 text-primary" aria-hidden />
                          ) : (
                            <Volume2Icon className="size-3.5" aria-hidden />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyPhrase(phrase.de)}
                          aria-label={`Copy phrase: ${phrase.de}`}
                          className="rounded-full border p-2 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                        >
                          {isCopied ? (
                            <CheckIcon className="size-3.5 text-primary" aria-hidden />
                          ) : (
                            <ClipboardCopyIcon className="size-3.5" aria-hidden />
                          )}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Tab 4: Graded Reading Passage & Examiner-Annotated Model Exam Essay */}
      {tab === "reading" && (
        <div className="space-y-6">
          {/* Graded Reading + Interactive Comprehension Check */}
          <article className="space-y-4 rounded-2xl border bg-background/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <Badge variant="outline" className="mb-1.5">
                  {extras.reading.genre}
                </Badge>
                <h3 lang="de" className="font-heading text-xl font-semibold">
                  {extras.reading.title}
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => speakGerman(extras.reading.paragraphsDe.join(" "))}
                >
                  {speakingText === extras.reading.paragraphsDe.join(" ") ? (
                    <>
                      <SquareIcon className="mr-1.5 size-3.5" aria-hidden />
                      Stop audio
                    </>
                  ) : (
                    <>
                      <Volume2Icon className="mr-1.5 size-3.5" aria-hidden />
                      Listen ({speechRate}×)
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => setShowReadingTranslation((v) => !v)}
                >
                  {showReadingTranslation ? "Hide English" : "Show English"}
                </Button>
              </div>
            </div>

            <div className="space-y-3 text-sm leading-relaxed">
              {extras.reading.paragraphsDe.map((para, idx) => (
                <div key={idx} className="space-y-1">
                  <p lang="de" className="text-foreground">
                    {para}
                  </p>
                  {showReadingTranslation && extras.reading.paragraphsEn[idx] && (
                    <p className="text-xs italic text-muted-foreground">
                      {extras.reading.paragraphsEn[idx]}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 border-t pt-3">
              {extras.reading.keyVocab.map((kv) => (
                <span key={kv.de} className="rounded-full border bg-card px-3 py-1 text-xs">
                  <strong lang="de">{kv.de}</strong> ·{" "}
                  <span className="text-muted-foreground">{kv.en}</span>
                </span>
              ))}
            </div>

            {/* Interactive 2-question Comprehension Check */}
            <div className="space-y-3 border-t pt-4">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Reading Comprehension Check
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {extras.reading.questions.map((q, qIdx) => {
                  const key = `${activeLevel}-q-${qIdx}`;
                  const chosen = quizAnswers[key];
                  return (
                    <div key={key} className="space-y-2 rounded-2xl border bg-card p-4 text-xs">
                      <p lang="de" className="font-semibold text-foreground">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt) => {
                          const selected = chosen === opt;
                          const right = opt === q.answer;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [key]: opt }))}
                              className={cn(
                                "flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                                !chosen
                                  ? "border-border bg-background hover:border-primary/50"
                                  : right
                                    ? "border-primary bg-primary/10 font-semibold text-foreground"
                                    : selected
                                      ? "border-destructive bg-destructive/10 text-destructive"
                                      : "border-border bg-muted/30 text-muted-foreground",
                              )}
                            >
                              <span lang="de">{opt}</span>
                              {chosen && right && (
                                <CheckCircle2Icon
                                  className="size-3.5 shrink-0 text-primary"
                                  aria-hidden
                                />
                              )}
                              {chosen && selected && !right && (
                                <XCircleIcon
                                  className="size-3.5 shrink-0 text-destructive"
                                  aria-hidden
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {chosen && (
                        <p lang="de" className="pt-1 text-[11px] text-muted-foreground">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </article>

          {/* Examiner-Annotated Model Exam Writing Sample */}
          <article className="space-y-4 rounded-2xl border bg-background/70 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{extras.modelWriting.examTask}</Badge>
                  <span className="text-xs font-medium text-muted-foreground">
                    {extras.modelWriting.wordCount}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  <strong>Exam prompt:</strong> {extras.modelWriting.promptSummary}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => speakGerman(extras.modelWriting.textDe)}
                >
                  <Volume2Icon className="mr-1.5 size-3.5" aria-hidden />
                  Listen
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-full"
                  onClick={() => setShowEssayTranslation((v) => !v)}
                >
                  {showEssayTranslation ? "Hide English" : "Show English"}
                </Button>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-4 text-sm leading-relaxed whitespace-pre-line">
              <p lang="de">{extras.modelWriting.textDe}</p>
              {showEssayTranslation && (
                <p className="mt-3 border-t pt-3 text-xs italic text-muted-foreground">
                  {extras.modelWriting.textEn}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Why this scores full marks
              </p>
              <ul className="space-y-1 text-xs text-foreground/90">
                {extras.modelWriting.examinerNotes.map((note) => (
                  <li key={note} className="flex items-start gap-2">
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </div>
      )}

      {/* Tab 5: Audio Shadowing & German Pronunciation Lab */}
      {tab === "audio" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/70 p-4">
            <div>
              <h3 className="font-heading text-lg font-semibold">
                {activeLevel} Pronunciation &amp; Shadowing Deck
              </h3>
              <p className="text-xs text-muted-foreground">
                Play each sentence in German, pause, and repeat aloud matching rhythm and stress.
              </p>
            </div>
            <div className="flex items-center gap-1.5" role="group" aria-label="Playback speed">
              <span className="text-xs text-muted-foreground">Speed:</span>
              {([0.75, 1] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSpeechRate(rate)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
                    speechRate === rate
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {rate === 0.75 ? "0.75× Slow" : "1.0× Normal"}
                </button>
              ))}
            </div>
          </div>

          {/* Phonetic Rules for this Level */}
          <div className="grid gap-3 sm:grid-cols-2">
            {extras.pronunciationRules.map((rule) => (
              <div key={rule.sound} className="rounded-2xl border bg-background/70 p-4 text-xs">
                <p className="font-heading text-base font-semibold text-primary">{rule.sound}</p>
                <p className="mt-1 text-foreground/90">{rule.guide}</p>
                <p lang="de" className="mt-2 font-medium text-muted-foreground">
                  {rule.examples.join(" · ")}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Playable Shadowing Sentences */}
          <ul className="space-y-2.5">
            {extras.shadowing.map((item) => {
              const playing = speakingText === item.de;
              return (
                <li
                  key={item.de}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-background/70 p-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p lang="de" className="font-heading text-base font-semibold">
                      {item.de}
                    </p>
                    <p className="text-xs text-muted-foreground">{item.en}</p>
                    <Badge variant="outline" className="text-[10px]">
                      Focus: {item.focus}
                    </Badge>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={playing ? "default" : "outline"}
                    className="rounded-full"
                    onClick={() => speakGerman(item.de)}
                  >
                    {playing ? (
                      <>
                        <SquareIcon className="mr-1.5 size-3.5" aria-hidden />
                        Stop
                      </>
                    ) : (
                      <>
                        <Volume2Icon className="mr-1.5 size-3.5" aria-hidden />
                        Play German
                      </>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Tab 6: Live Level Grammar Topics */}
      {tab === "grammar" && (
        <div className="space-y-4">
          {grammar.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-28 rounded-2xl" />
            </div>
          ) : grammarItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No published grammar topics found for {activeLevel} yet.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {grammarItems.map((topic) => (
                <li key={topic.id}>
                  <Link
                    href={`/grammar/${topic.id}`}
                    className="flex h-full flex-col justify-between gap-2 rounded-2xl border bg-background/70 p-4 transition-colors hover:border-primary/50"
                  >
                    <div>
                      <span className="font-heading text-base font-semibold">{topic.title}</span>
                      {topic.summary.en && (
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {topic.summary.en}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                      Open lesson &amp; drill
                      <ArrowRightIcon className="size-3" aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Tab 5: Live Level Vocabulary Pack */}
      {tab === "vocabulary" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              Live published <strong>{activeLevel}</strong> vocabulary entries from the DeutschAI
              lexicon.
            </p>
            <div className="flex gap-2">
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link href="/vocabulary">Open full dictionary</Link>
              </Button>
              <Button asChild size="sm" className="rounded-full">
                <Link href="/review">Study with Flashcards</Link>
              </Button>
            </div>
          </div>

          {vocab.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </div>
          ) : (
            <>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {vocabItems.slice(0, 24).map((word) => (
                  <li key={word.id} className="rounded-2xl border bg-background/70 p-3.5 text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span lang="de" className="font-heading text-base font-semibold">
                        {word.article ? (
                          <span className="font-normal text-muted-foreground">{word.article} </span>
                        ) : null}
                        {word.lemma}
                      </span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] capitalize">
                        {word.part_of_speech}
                      </span>
                    </div>
                    <p className="mt-0.5 font-medium text-muted-foreground">
                      {word.translations.en}
                    </p>
                    {word.plural && (
                      <p lang="de" className="mt-0.5 text-[11px] text-muted-foreground">
                        Pl. {word.plural}
                      </p>
                    )}
                    {word.example_de && (
                      <p lang="de" className="mt-1.5 line-clamp-2 italic text-foreground/80">
                        „{word.example_de}“
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              {vocab.hasNextPage && (
                <div className="text-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-full"
                    disabled={vocab.isFetchingNextPage}
                    onClick={() => void vocab.fetchNextPage()}
                  >
                    {vocab.isFetchingNextPage
                      ? "Loading more words…"
                      : `Load more ${activeLevel} words`}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Tab 6: 4-Week Mastery Study Plan */}
      {tab === "plan" && (
        <ol className="grid gap-4 md:grid-cols-2">
          {kit.fourWeekPlan.map((step) => (
            <li key={step.week} className="rounded-2xl border bg-background/70 p-5">
              <div className="mb-2 flex items-center gap-2">
                <Badge>{step.week}</Badge>
                <h3 className="font-heading text-base font-semibold">{step.focus}</h3>
              </div>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {step.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2">
                    <CheckIcon className="mt-1 size-3.5 shrink-0 text-primary" aria-hidden />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
