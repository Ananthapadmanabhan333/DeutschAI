"use client";

import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import {
  ArrowRightIcon,
  AwardIcon,
  BookOpenIcon,
  BrainCircuitIcon,
  CheckCircle2Icon,
  CompassIcon,
  GraduationCapIcon,
  LanguagesIcon,
  ScrollTextIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TurtleIcon,
  Volume2Icon,
  XCircleIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  ACADEMY_COURSES,
  ACADEMY_GRAMMAR_KB,
  ACADEMY_VOCABULARY,
  ALL_CEFR_LEVELS,
  EXAM_PROVIDERS,
  VOCABULARY_COLLECTIONS,
  recommendForMistakeCategory,
  validateAcademyContent,
  type AcademyGrammarTopic,
  type CourseReadiness,
} from "@/lib/academy-curriculum";
import {
  useMe,
  useMistakeSummary,
  useReviewStats,
  type CefrLevel,
} from "@/lib/api/queries";
import { playCue } from "@/lib/feedback";
import { cn } from "@/lib/utils";

type AcademyTab = "curriculum" | "grammar" | "vocabulary" | "adaptive" | "quality";

const STATUS_BADGE: Record<CourseReadiness, { label: string; style: string }> = {
  ready: {
    label: "Ready",
    style: "bg-primary text-primary-foreground",
  },
  in_progress: {
    label: "In Progress",
    style: "bg-stamp/25 text-foreground border border-stamp/50",
  },
  planned: {
    label: "Planned",
    style: "bg-muted text-muted-foreground",
  },
};

function speakGerman(text: string, rate = 0.95) {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "de-DE";
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

/**
 * DeutschAI Academy & Intelligence Hub (`/academy`):
 * Unifies the complete A1–C2 structured syllabus (71 courses), 12-field deep Grammar Knowledge
 * Base with interactive exercises, structured vocabulary & der/die/das trainer linked to
 * DeutschAI World 3D objects, live backend mistake-driven Adaptive Engine, Goethe/telc/TestDaF/
 * ÖSD exam matrix, and automated linguistic content QA validator.
 */
export function AcademyHub() {
  const [tab, setTab] = useState<AcademyTab>("curriculum");
  const [levelFilter, setLevelFilter] = useState<CefrLevel | "ALL">("A1");
  const [activeGrammarId, setActiveGrammarId] = useState<string>(ACADEMY_GRAMMAR_KB[0]!.id);
  const [vocabSearch, setVocabSearch] = useState("");
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, string>>({});

  // Interactive der/die/das Article Drill state
  const nounEntries = ACADEMY_VOCABULARY.filter((v) => v.partOfSpeech === "noun" && v.article);
  const [articleIdx, setArticleIdx] = useState(0);
  const [articlePick, setArticlePick] = useState<string | null>(null);
  const [articleScore, setArticleScore] = useState({ correct: 0, total: 0 });

  // Live backend Adaptive Intelligence hooks
  const me = useMe();
  const mistakes = useMistakeSummary();
  const reviewStats = useReviewStats();
  const qaReport = validateAcademyContent();

  const filteredCourses =
    levelFilter === "ALL"
      ? ACADEMY_COURSES
      : ACADEMY_COURSES.filter((c) => c.level === levelFilter);

  const filteredGrammar =
    levelFilter === "ALL"
      ? ACADEMY_GRAMMAR_KB
      : ACADEMY_GRAMMAR_KB.filter((g) => g.level === levelFilter);

  const activeGrammar: AcademyGrammarTopic =
    ACADEMY_GRAMMAR_KB.find((g) => g.id === activeGrammarId) ??
    filteredGrammar[0] ??
    ACADEMY_GRAMMAR_KB[0]!;

  const searchLower = vocabSearch.trim().toLowerCase();
  const filteredVocab = ACADEMY_VOCABULARY.filter((v) => {
    const levelMatch = levelFilter === "ALL" || v.cefrLevel === levelFilter;
    if (!levelMatch) return false;
    if (!searchLower) return true;
    return (
      v.german.toLowerCase().includes(searchLower) ||
      v.english.toLowerCase().includes(searchLower) ||
      v.collectionId.toLowerCase().includes(searchLower)
    );
  });

  const currentNoun = nounEntries[articleIdx % nounEntries.length]!;

  const openGrammarTopic = (id: string) => {
    setActiveGrammarId(id);
    setTab("grammar");
    playCue("select");
  };

  const answerGrammarExercise = (exId: string, option: string, correct: string) => {
    if (exerciseAnswers[exId]) return;
    setExerciseAnswers((prev) => ({ ...prev, [exId]: option }));
    if (option === correct) {
      playCue("correct");
    } else {
      playCue("error");
    }
  };

  const answerArticleDrill = (choice: "der" | "die" | "das") => {
    if (articlePick !== null) return;
    setArticlePick(choice);
    const right = choice === currentNoun.article;
    setArticleScore((s) => ({
      correct: s.correct + (right ? 1 : 0),
      total: s.total + 1,
    }));
    if (right) {
      playCue("correct");
      speakGerman(`${currentNoun.article} ${currentNoun.german}`, 0.94);
    } else {
      playCue("error");
    }
  };

  const nextArticleDrill = () => {
    setArticleIdx((i) => (i + 1) % nounEntries.length);
    setArticlePick(null);
  };

  const openWeaknesses = (mistakes.data ?? [])
    .filter((m) => m.unresolved > 0)
    .sort((a, b) => b.unresolved - a.unresolved);

  return (
    <div className="space-y-6">
      {/* Top Hero Summary Strip */}
      <div className="grid gap-3 rounded-3xl border bg-sidebar p-5 text-sidebar-foreground shadow-raised sm:grid-cols-4 sm:p-6">
        <div>
          <p className="text-xs font-medium text-sidebar-muted-foreground">CEFR Syllabus</p>
          <p className="mt-0.5 font-heading text-2xl font-semibold text-stamp">
            A1 – C2 · {qaReport.coursesCount} Courses
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-sidebar-muted-foreground">12-Field Grammar KB</p>
          <p className="mt-0.5 font-heading text-2xl font-semibold">
            {qaReport.grammarTopicsCount} Modules · {qaReport.exercisesCount} Drills
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-sidebar-muted-foreground">Lexicon Structure</p>
          <p className="mt-0.5 font-heading text-2xl font-semibold">
            {qaReport.collectionsCount} Topics · der/die/das
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-sidebar-muted-foreground">Content QA Gate</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-heading text-xl font-semibold text-emerald-300">
            <ShieldCheckIcon className="size-5" aria-hidden />
            {qaReport.valid ? "100% Validated" : `${qaReport.issues.length} Issues`}
          </p>
        </div>
      </div>

      {/* Main Studio Tabs — single-row scroll rail on mobile */}
      <div
        role="tablist"
        aria-label="DeutschAI Academy sections"
        className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
      >
        {(
          [
            { id: "curriculum", label: "A1–C2 Curriculum", icon: BookOpenIcon },
            { id: "grammar", label: "Grammar KB", icon: ScrollTextIcon },
            { id: "vocabulary", label: "Vocab & Articles", icon: LanguagesIcon },
            { id: "adaptive", label: "Adaptive AI & Exams", icon: BrainCircuitIcon },
            { id: "quality", label: "Content QA & CMS", icon: ShieldCheckIcon },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-medium transition-colors sm:text-sm",
              tab === id
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {/* Shared CEFR Level Filter Bar (A1–C2 + All) for Curriculum, Grammar & Vocab */}
      {(tab === "curriculum" || tab === "grammar" || tab === "vocabulary") && (
        <div
          role="group"
          aria-label="Filter by CEFR level"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap"
        >
          {(["ALL", ...ALL_CEFR_LEVELS] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              aria-pressed={levelFilter === lvl}
              onClick={() => setLevelFilter(lvl)}
              className={cn(
                "shrink-0 cursor-pointer rounded-full border px-3.5 py-1.5 font-heading text-xs font-semibold transition-colors sm:text-sm",
                levelFilter === lvl
                  ? "border-stamp bg-stamp text-stamp-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {lvl === "ALL" ? "All A1–C2" : lvl}
            </button>
          ))}
        </div>
      )}

      {/* TAB 1: COMPLETE A1–C2 CURRICULUM */}
      {tab === "curriculum" && (
        <section aria-labelledby="curriculum-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="curriculum-heading" className="font-heading text-2xl font-semibold">
                {levelFilter === "ALL"
                  ? "Complete A1–C2 Curriculum Syllabus (71 Courses)"
                  : `${levelFilter} Structured Pathway (${filteredCourses.length} Courses)`}
              </h2>
              <p className="text-sm text-muted-foreground">
                Honest readiness status per course — open ready grammar modules, live lessons, or
                linked 3D German city missions.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-full">
                <Link href="/courses">Live Course Reader</Link>
              </Button>
              <Button asChild size="sm" className="rounded-full">
                <Link href="/world/city">
                  <CompassIcon className="size-4" aria-hidden />
                  Open-World City
                </Link>
              </Button>
            </div>
          </div>

          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const badge = STATUS_BADGE[course.status];
              return (
                <li
                  key={course.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border bg-card p-5 shadow-card"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-heading text-xs font-semibold text-primary">
                        {course.level} · Unit {course.order}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          badge.style,
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <h3 className="font-heading text-lg font-semibold leading-snug">
                      {course.title}
                    </h3>
                    <p lang="de" className="text-xs font-medium text-muted-foreground">
                      {course.titleDe}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{course.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                    {course.linkedGrammarId && (
                      <button
                        type="button"
                        onClick={() => openGrammarTopic(course.linkedGrammarId!)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium hover:border-primary/50 hover:text-primary"
                      >
                        <ScrollTextIcon className="size-3" aria-hidden />
                        Study Grammar
                      </button>
                    )}
                    {course.worldHref && (
                      <Link
                        href={course.worldHref}
                        className="inline-flex items-center gap-1 rounded-full bg-sidebar px-3 py-1 text-xs font-medium text-stamp hover:opacity-90"
                      >
                        <CompassIcon className="size-3" aria-hidden />
                        {course.worldLabel ?? "Practise in 3D"}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* TAB 2: 12-FIELD DEEP GRAMMAR KNOWLEDGE BASE */}
      {tab === "grammar" && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.45fr)]">
          {/* Topic Selector List */}
          <ul className="space-y-2" aria-label="Grammar Knowledge Base topics">
            {filteredGrammar.map((topic) => {
              const selected = topic.id === activeGrammar.id;
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    onClick={() => setActiveGrammarId(topic.id)}
                    className={cn(
                      "w-full cursor-pointer rounded-2xl border p-3.5 text-left transition-colors",
                      selected
                        ? "border-primary bg-primary/8 shadow-sm"
                        : "bg-card hover:border-primary/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-sidebar px-2 py-0.5 font-heading text-[11px] font-semibold text-stamp">
                        {topic.level}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {topic.exercises.length} drills
                      </span>
                    </div>
                    <p lang="de" className="mt-1.5 font-heading text-sm font-semibold">
                      {topic.titleDe}
                    </p>
                    <p className="text-xs text-muted-foreground">{topic.englishTranslation}</p>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Active 12-Field Deep Grammar Module */}
          <article className="space-y-5 rounded-3xl border bg-card p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sidebar px-3 py-0.5 font-heading text-xs font-semibold text-stamp">
                    {activeGrammar.level} · Curated Curriculum
                  </span>
                  {activeGrammar.worldHref && (
                    <Link
                      href={activeGrammar.worldHref}
                      className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/8 px-2.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/15"
                    >
                      <CompassIcon className="size-3" aria-hidden />
                      Practise live in 3D World
                    </Link>
                  )}
                </div>
                <h2 lang="de" className="mt-2 font-heading text-2xl font-semibold">
                  {activeGrammar.titleDe}
                </h2>
                <p className="text-sm text-muted-foreground">{activeGrammar.englishTranslation}</p>
              </div>
            </div>

            {/* 1. Explanation & Sentence Structure */}
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-foreground">{activeGrammar.explanation}</p>
              <div className="rounded-2xl border border-stamp/40 bg-sidebar p-3.5 text-sidebar-foreground">
                <p className="text-[11px] font-semibold tracking-wider text-stamp uppercase">
                  Sentence Structure Formula
                </p>
                <p lang="de" className="mt-1 font-mono text-xs sm:text-sm">
                  {activeGrammar.sentenceStructure}
                </p>
              </div>
            </div>

            {/* 2. Paired German & English Examples with Audio */}
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Authentic German Examples
              </h3>
              <ul className="mt-2 space-y-2">
                {activeGrammar.examplesDe.map((de, i) => (
                  <li
                    key={de}
                    className="flex items-start justify-between gap-3 rounded-2xl border bg-muted/35 p-3"
                  >
                    <div>
                      <p lang="de" className="font-heading text-sm font-semibold">
                        {de}
                      </p>
                      <p className="text-xs text-muted-foreground">{activeGrammar.examplesEn[i]}</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => speakGerman(de)}
                      className="h-7 shrink-0 rounded-full px-2 text-xs"
                    >
                      <Volume2Icon className="size-3.5" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. Rules, Exceptions & Common Mistakes */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border bg-background p-4">
                <h3 className="text-xs font-semibold tracking-wider text-primary uppercase">
                  Core Rules
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed">
                  {activeGrammar.rules.map((r) => (
                    <li key={r} className="flex items-start gap-1.5">
                      <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border bg-background p-4">
                <h3 className="text-xs font-semibold tracking-wider text-terracotta uppercase">
                  Exceptions & Common Mistakes
                </h3>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed">
                  {activeGrammar.exceptions.map((ex) => (
                    <li key={ex} className="text-muted-foreground">
                      <strong className="text-foreground">Exception:</strong> {ex}
                    </li>
                  ))}
                  {activeGrammar.commonMistakes.map((m) => (
                    <li key={m.wrong} className="rounded-xl bg-muted/50 p-2">
                      <span lang="de" className="block text-destructive line-through">
                        ✗ {m.wrong}
                      </span>
                      <span lang="de" className="block font-semibold text-primary">
                        ✓ {m.right}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{m.why}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 4. Interactive Grammar Exercises */}
            <div className="space-y-3 border-t pt-4">
              <h3 className="flex items-center gap-1.5 font-heading text-lg font-semibold">
                <SparklesIcon className="size-4 text-primary" aria-hidden />
                Interactive Knowledge Check
              </h3>
              {activeGrammar.exercises.map((ex) => {
                const picked = exerciseAnswers[ex.id];
                const answered = Boolean(picked);
                const correct = picked === ex.answer;
                return (
                  <div key={ex.id} className="rounded-2xl border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">{ex.promptEn}</p>
                    <p lang="de" className="mt-1 font-heading text-base font-semibold">
                      {ex.sentenceDe}
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {ex.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          disabled={answered}
                          onClick={() => answerGrammarExercise(ex.id, opt, ex.answer)}
                          lang="de"
                          className={cn(
                            "cursor-pointer truncate rounded-xl border px-2 py-2 text-xs font-semibold transition-colors disabled:cursor-default sm:text-sm",
                            !answered && "bg-card hover:border-primary",
                            answered &&
                              opt === ex.answer &&
                              "border-primary bg-primary text-primary-foreground",
                            answered &&
                              picked === opt &&
                              opt !== ex.answer &&
                              "border-destructive bg-destructive/10 text-destructive",
                          )}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {answered && (
                      <p className="mt-2.5 flex items-start gap-1.5 text-xs text-foreground">
                        {correct ? (
                          <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                        ) : (
                          <XCircleIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                        )}
                        <span>{ex.explanation}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 5. Real-world usage & Related topics */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
              <span>
                <strong className="text-foreground">Real-world usage:</strong>{" "}
                {activeGrammar.realWorldUsage}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {activeGrammar.relatedTopicIds.map((rid) => {
                  const rel = ACADEMY_GRAMMAR_KB.find((g) => g.id === rid);
                  if (!rel) return null;
                  return (
                    <button
                      key={rid}
                      type="button"
                      onClick={() => setActiveGrammarId(rid)}
                      className="cursor-pointer rounded-full border px-2.5 py-0.5 font-medium text-primary hover:bg-primary/10"
                    >
                      {rel.level}: {rel.englishTranslation}
                    </button>
                  );
                })}
              </div>
            </div>
          </article>
        </div>
      )}

      {/* TAB 3: VOCABULARY, 44 COLLECTIONS & INTERACTIVE DER/DIE/DAS TRAINER */}
      {tab === "vocabulary" && (
        <div className="space-y-6">
          {/* Interactive der / die / das Article Mastery Drill */}
          <section className="rounded-3xl border bg-sidebar p-5 text-sidebar-foreground shadow-raised sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold tracking-wider text-stamp uppercase">
                  Active-Recall Article Engine (der / die / das)
                </span>
                <h2 className="mt-1 font-heading text-2xl font-semibold">
                  Which article goes with{" "}
                  <span lang="de" className="text-stamp">
                    {currentNoun.german}
                  </span>
                  ?
                </h2>
                <p className="text-xs text-sidebar-muted-foreground">
                  Meaning: {currentNoun.english} · Level {currentNoun.cefrLevel} ·{" "}
                  {currentNoun.pronunciation}
                </p>
              </div>
              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold">
                Score: {articleScore.correct}/{articleScore.total}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 sm:max-w-md">
              {(["der", "die", "das"] as const).map((art) => (
                <button
                  key={art}
                  type="button"
                  disabled={articlePick !== null}
                  onClick={() => answerArticleDrill(art)}
                  lang="de"
                  className={cn(
                    "cursor-pointer rounded-2xl border py-3 font-heading text-base font-semibold transition-all disabled:cursor-default",
                    articlePick === null &&
                      "border-white/20 bg-white/10 text-sidebar-foreground hover:border-stamp hover:bg-stamp/20",
                    articlePick !== null &&
                      art === currentNoun.article &&
                      "border-stamp bg-stamp text-stamp-foreground",
                    articlePick === art &&
                      art !== currentNoun.article &&
                      "border-red-400 bg-red-500/20 text-red-200",
                  )}
                >
                  {art}
                </button>
              ))}
            </div>

            {articlePick && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 text-xs">
                <div>
                  <p lang="de" className="font-heading text-sm font-semibold text-stamp">
                    {currentNoun.article} {currentNoun.german} (Plural: {currentNoun.plural})
                  </p>
                  <p lang="de" className="mt-0.5 text-sidebar-foreground/90">
                    „{currentNoun.exampleDe}“ — {currentNoun.exampleEn}
                  </p>
                </div>
                <Button type="button" variant="stamp" size="sm" onClick={nextArticleDrill} className="rounded-full">
                  Next noun →
                </Button>
              </div>
            )}
          </section>

          {/* Searchable Curated Lexicon + 3D World Bridge */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input
              value={vocabSearch}
              onChange={(e) => setVocabSearch(e.target.value)}
              placeholder="Search German word, English meaning, or topic…"
              aria-label="Search curated vocabulary"
              className="max-w-sm rounded-full"
            />
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-full">
                <Link href="/lab">Open Verb Conjugator & Declension Lab</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-full">
                <Link href="/vocabulary">Full Dictionary & SRS</Link>
              </Button>
            </div>
          </div>

          <ul className="grid gap-4 md:grid-cols-2">
            {filteredVocab.map((v) => (
              <li key={v.id} className="rounded-2xl border bg-card p-4 shadow-card">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-sidebar px-2 py-0.5 font-heading text-[10px] font-semibold text-stamp">
                        {v.cefrLevel}
                      </span>
                      <span className="text-[11px] text-muted-foreground">{v.pronunciation}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                        {v.collectionId}
                      </span>
                    </div>
                    <h3 lang="de" className="mt-1.5 font-heading text-xl font-semibold">
                      {v.article && (
                        <span
                          className={cn(
                            "mr-1",
                            v.article === "der"
                              ? "text-sky-600 dark:text-sky-300"
                              : v.article === "die"
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-emerald-700 dark:text-emerald-300",
                          )}
                        >
                          {v.article}
                        </span>
                      )}
                      {v.german}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {v.english}
                      {v.plural && ` · Pl: ${v.plural}`}
                      {v.genitive && ` · Gen: ${v.genitive}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => speakGerman(`${v.article ?? ""} ${v.german}. ${v.exampleDe}`, 0.95)}
                      className="h-8 rounded-full px-2"
                    >
                      <Volume2Icon className="size-3.5" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => speakGerman(`${v.article ?? ""} ${v.german}. ${v.exampleDe}`, 0.7)}
                      className="h-8 rounded-full px-2"
                    >
                      <TurtleIcon className="size-3.5" aria-hidden />
                    </Button>
                  </div>
                </div>
                <p lang="de" className="mt-2.5 border-t pt-2.5 text-xs font-medium">
                  „{v.exampleDe}“
                </p>
                <p className="text-xs text-muted-foreground">{v.exampleEn}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted-foreground">
                    {v.synonyms.length > 0 && `Syn: ${v.synonyms.join(", ")}`}
                  </span>
                  {v.worldInteriorId && (
                    <Link
                      href={`/world/${v.worldInteriorId}`}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <CompassIcon className="size-3" aria-hidden />
                      Inspect in 3D {v.worldInteriorId} →
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {/* All 44 Canonical Vocabulary Collections Index */}
          <div className="rounded-3xl border bg-card p-5 shadow-card">
            <h3 className="font-heading text-lg font-semibold">
              All {VOCABULARY_COLLECTIONS.length} Canonical Vocabulary Collections (A1–C2)
            </h3>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {VOCABULARY_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setVocabSearch(col.id)}
                  className="cursor-pointer rounded-full border bg-muted/40 px-2.5 py-1 text-xs hover:border-primary/50"
                >
                  <span className="mr-1 font-heading font-semibold text-primary">
                    {col.minLevel}
                  </span>
                  {col.nameEn}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ADAPTIVE INTELLIGENCE & GOETHE / TELC / TESTDAF / ÖSD EXAM MATRIX */}
      {tab === "adaptive" && (
        <div className="space-y-6">
          {/* Live Mistake-Driven Adaptive Study Prescription */}
          <section className="rounded-3xl border bg-card p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-0.5 text-xs font-semibold text-secondary-foreground">
                  <BrainCircuitIcon className="size-3.5" aria-hidden />
                  Live Adaptive Learner Model · Target {me.data?.profile?.target_level ?? "A1"}
                </span>
                <h2 className="mt-2 font-heading text-2xl font-semibold">
                  Your Personalized Study Prescriptions
                </h2>
                <p className="text-sm text-muted-foreground">
                  Generated directly from your live mistake history and SRS review queue (
                  {reviewStats.data?.due_now ?? 0} cards due now).
                </p>
              </div>
              <Button asChild size="sm" variant="outline" className="rounded-full">
                <Link href="/practice">Launch Adaptive Drill</Link>
              </Button>
            </div>

            {openWeaknesses.length > 0 ? (
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {openWeaknesses.slice(0, 4).map((m) => {
                  const rec = recommendForMistakeCategory(m.category);
                  return (
                    <li key={m.category} className="rounded-2xl border bg-background p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-sm font-semibold capitalize">
                          Weakness: {m.category.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full bg-terracotta/15 px-2.5 py-0.5 text-xs font-semibold text-terracotta">
                          {m.unresolved} open
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">{rec.labTip}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => openGrammarTopic(rec.grammarTopic.id)}
                          className="rounded-full text-xs"
                        >
                          Study {rec.grammarTopic.level} Rule
                        </Button>
                        <Button asChild size="sm" variant="outline" className="rounded-full text-xs">
                          <Link href={rec.worldHref}>{rec.worldLabel}</Link>
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-4 rounded-2xl border bg-muted/35 p-4 text-sm text-muted-foreground">
                No unresolved mistake patterns yet! Complete a lesson, quiz, or Open-World AI
                mission and DeutschAI will automatically diagnose weak cases, genders, or word-order
                habits here.
              </div>
            )}
          </section>

          {/* Goethe-Zertifikat, telc, TestDaF & ÖSD Exam Matrix */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-2xl font-semibold">
                  Goethe, telc, TestDaF & ÖSD Preparation Paths
                </h2>
                <p className="text-xs text-muted-foreground">
                  Original CEFR exam preparation guides & practice formats — DeutschAI does not
                  reproduce official copyrighted exam papers or issue official certification.
                </p>
              </div>
              <Button asChild className="rounded-full">
                <Link href="/exams">
                  <GraduationCapIcon className="size-4" aria-hidden />
                  Open Timed Mock Exams
                  <ArrowRightIcon className="size-4" aria-hidden />
                </Link>
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {EXAM_PROVIDERS.map((exam) => (
                <article key={exam.id} className="rounded-2xl border bg-card p-5 shadow-card">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-heading text-xl font-semibold">{exam.name}</h3>
                    <span className="rounded-full bg-sidebar px-2.5 py-0.5 font-heading text-[11px] font-semibold text-stamp">
                      {exam.levels}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{exam.audience}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {exam.modules.map((mod) => (
                      <span
                        key={mod}
                        lang="de"
                        className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground"
                      >
                        {mod}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-foreground">
                    <strong>Scoring:</strong> {exam.scoringNote}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{exam.officialFocus}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: CONTENT QUALITY VALIDATOR & PROVENANCE GOVERNANCE */}
      {tab === "quality" && (
        <section className="space-y-4 rounded-3xl border bg-card p-5 shadow-card sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-2xl font-semibold">
                Automated Linguistic Quality & Provenance Gate
              </h2>
              <p className="text-sm text-muted-foreground">
                Live execution of <code className="text-xs">validateAcademyContent()</code>{" "}
                enforcing German articles, plurals, duplicate detection, CEFR tags, and answer keys.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1 text-xs font-semibold text-primary-foreground">
              <AwardIcon className="size-4" aria-hidden />
              {qaReport.valid ? "0 Linguistic Defects" : `${qaReport.issues.length} Defects`}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-background p-4">
              <p className="text-xs text-muted-foreground">Structured A1–C2 Courses</p>
              <p className="mt-1 font-heading text-2xl font-semibold">{qaReport.coursesCount}</p>
            </div>
            <div className="rounded-2xl border bg-background p-4">
              <p className="text-xs text-muted-foreground">12-Field Grammar Modules</p>
              <p className="mt-1 font-heading text-2xl font-semibold">
                {qaReport.grammarTopicsCount} ({qaReport.exercisesCount} exercises)
              </p>
            </div>
            <div className="rounded-2xl border bg-background p-4">
              <p className="text-xs text-muted-foreground">Vocabulary Collections</p>
              <p className="mt-1 font-heading text-2xl font-semibold">
                {qaReport.collectionsCount} topics ({qaReport.vocabularyCount} curated core entries)
              </p>
            </div>
            <div className="rounded-2xl border bg-background p-4">
              <p className="text-xs text-muted-foreground">Backend CMS & GraphRAG</p>
              <p className="mt-1 font-heading text-lg font-semibold text-primary">
                Connected & Audited
              </p>
            </div>
          </div>

          <div className="rounded-2xl border bg-muted/35 p-4 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Provenance Contract:</strong> Canonical curriculum
            rules, declensions, and vocabulary entries are strictly tagged{" "}
            <code>curated_curriculum</code> and validated in Vitest CI. Live AI Tutor & Open-World
            NPC turns are generated dynamically via FastAPI GraphRAG (<code>/v1/ai/conversations</code>)
            and clearly separated from reviewed curriculum records.
          </div>
        </section>
      )}
    </div>
  );
}
