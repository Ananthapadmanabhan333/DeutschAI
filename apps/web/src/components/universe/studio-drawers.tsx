"use client";

import {
  ArrowRightIcon,
  BookOpenIcon,
  BotIcon,
  CheckCircle2Icon,
  HeadphonesIcon,
  MicIcon,
  PenLineIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Volume2Icon,
  XCircleIcon,
} from "lucide-react";
import { useState, type FormEvent } from "react";

import {
  ACADEMY_COURSES,
  ACADEMY_VOCABULARY,
  ALL_CEFR_LEVELS,
  VOCABULARY_COLLECTIONS,
} from "@/lib/academy-curriculum";
import type { CefrLevel } from "@/lib/api/queries";
import {
  ALL_GRAMMAR_KB,
  CITY_BUILDING_DOSSIERS,
  FOUR_SKILL_ACTIVITIES,
  GRAMMAR_18_CATEGORIES,
  analyzeGermanInput,
  grammarTopicMatchesCategory,
  validateDeutschAI3Content,
  type CityBuildingDossier,
  type EvidenceMasteryState,
} from "@/lib/learning-studios";
import { AudioManager, type GlobeSatelliteNode } from "@/lib/universe";
import { cn } from "@/lib/utils";

export type StudioDestination =
  | "city"
  | "academy"
  | "grammar"
  | "vocab"
  | "speaking"
  | "listening"
  | "reading"
  | "writing"
  | "tutor"
  | "globe";

/** 1. CITY BUILDING EDUCATIONAL DOSSIERS (Section 5 & 12) */
export function CityDossierPanel({
  onJump,
}: {
  onJump: (dest: StudioDestination, contextTopic?: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(CITY_BUILDING_DOSSIERS[0]!.id);
  const b: CityBuildingDossier =
    CITY_BUILDING_DOSSIERS.find((x) => x.id === selectedId) ?? CITY_BUILDING_DOSSIERS[0]!;

  return (
    <div className="space-y-3.5 text-xs">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {CITY_BUILDING_DOSSIERS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => {
              AudioManager.playCue("select");
              setSelectedId(d.id);
            }}
            className={cn(
              "shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors",
              d.id === b.id
                ? "border-sky-400 bg-sky-500/25 text-[#F4F7FB]"
                : "border-white/12 bg-white/5 text-[#9AA7BD] hover:text-white",
            )}
          >
            {d.nameDe}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-sky-400/25 bg-black/30 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#D7B56D] px-2 py-0.5 font-heading text-[10px] font-bold text-[#0B0E14]">
            {b.cefr} · {b.districtEn}
          </span>
          <span className="text-[10px] text-[#38BDF8]">{b.nameEn}</span>
        </div>
        <h3 className="mt-1.5 font-heading text-lg font-semibold text-[#F4F7FB]">{b.nameDe}</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-[#DCE7F8]">{b.purpose}</p>

        <div className="mt-2.5 space-y-1">
          <p className="text-[10px] font-semibold tracking-wider text-[#D7B56D] uppercase">
            Learning Objectives
          </p>
          <ul className="space-y-1 text-[11px] text-[#9AA7BD]">
            {b.learningObjectives.map((obj) => (
              <li key={obj} className="flex items-start gap-1.5">
                <CheckCircle2Icon className="mt-0.5 size-3 shrink-0 text-[#38BDF8]" aria-hidden />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
          {b.activities.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => {
                AudioManager.playCue("transition");
                if (act.targetRealm === "skills") {
                  onJump(act.kind === "listening" ? "listening" : act.kind === "writing" ? "writing" : "speaking");
                } else if (act.targetRealm === "missions") {
                  onJump("tutor", `Café Mission & ${b.nameDe}`);
                } else {
                  onJump(act.targetRealm, act.topicId);
                }
              }}
              className="flex cursor-pointer items-center justify-between gap-1.5 rounded-xl border border-white/15 bg-white/6 px-2.5 py-2 text-left text-[11px] font-semibold text-[#F4F7FB] transition-colors hover:border-sky-400 hover:bg-sky-500/20"
            >
              <span className="truncate">{act.label}</span>
              <ArrowRightIcon className="size-3 shrink-0 text-[#38BDF8]" aria-hidden />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 2. COMPLETE A1–C2 ACADEMY CURRICULUM STUDIO (Section 6 & 15) */
export function AcademyStudioPanel({
  level,
  onSelectLevel,
  onJump,
}: {
  level: CefrLevel;
  onSelectLevel: (l: CefrLevel) => void;
  onJump: (dest: StudioDestination, contextTopic?: string) => void;
}) {
  const levelCourses = ACADEMY_COURSES.filter((c) => c.level === level);
  const readyCount = levelCourses.filter((c) => c.status === "ready").length;
  const validation = validateDeutschAI3Content();

  return (
    <div className="space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {ALL_CEFR_LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onSelectLevel(l)}
              className={cn(
                "cursor-pointer rounded-full border px-2.5 py-0.5 font-heading text-xs font-bold transition-colors",
                l === level
                  ? "border-[#D7B56D] bg-[#D7B56D] text-[#0B0E14]"
                  : "border-white/15 bg-white/5 text-[#9AA7BD] hover:text-white",
              )}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          <ShieldCheckIcon className="size-3" aria-hidden />
          {validation.valid ? "Reviewed Curriculum · 0 Issues" : `${validation.issues.length} Issues`}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5 text-center">
        <div>
          <span className="block font-heading text-base font-bold text-[#38BDF8]">
            {levelCourses.length}
          </span>
          <span className="text-[10px] text-[#9AA7BD]">{level} Courses</span>
        </div>
        <div>
          <span className="block font-heading text-base font-bold text-[#D7B56D]">
            {readyCount}
          </span>
          <span className="text-[10px] text-[#9AA7BD]">Interactive Now</span>
        </div>
        <div>
          <span className="block font-heading text-base font-bold text-violet-300">
            ~{levelCourses.length * 4}h
          </span>
          <span className="text-[10px] text-[#9AA7BD]">Est. Study Time</span>
        </div>
      </div>

      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {levelCourses.map((c) => (
          <li
            key={c.id}
            className="rounded-xl border border-white/12 bg-white/5 p-3 transition-colors hover:border-sky-400/50"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-heading text-sm font-semibold text-[#F4F7FB]">
                  {c.order}. {c.title}
                </p>
                <p lang="de" className="text-[10px] text-[#38BDF8]">
                  {c.titleDe}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/15 bg-black/30 px-2 py-0.5 text-[9px] font-semibold text-[#D7B56D] uppercase">
                {c.status === "ready" ? "Ready" : "Syllabus"}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-[#9AA7BD]">{c.summary}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.linkedGrammarId && (
                <button
                  type="button"
                  onClick={() => onJump("grammar", c.linkedGrammarId)}
                  className="cursor-pointer rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/35"
                >
                  Study Grammar →
                </button>
              )}
              <button
                type="button"
                onClick={() => onJump("tutor", `Course: ${c.title} (${c.level})`)}
                className="cursor-pointer rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/30"
              >
                Practice with AI Tutor →
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 3. COMPLETE 18-CATEGORY GRAMMAR ACADEMY STUDIO (Section 7) */
export function GrammarStudioPanel({
  initialTopicId,
  evidence,
  onRecordResult,
  onAskTutor,
}: {
  initialTopicId?: string;
  evidence: EvidenceMasteryState;
  onRecordResult: (kind: "grammar", id: string, correct: boolean, mistakeCat?: string) => void;
  onAskTutor: (context: string) => void;
}) {
  const [cat, setCat] = useState<string>("all");
  const filtered = ALL_GRAMMAR_KB.filter((t) => grammarTopicMatchesCategory(t, cat));
  const [selectedId, setSelectedId] = useState<string>(initialTopicId || ALL_GRAMMAR_KB[0]!.id);
  const topic =
    filtered.find((t) => t.id === selectedId) ??
    ALL_GRAMMAR_KB.find((t) => t.id === selectedId) ??
    filtered[0] ??
    ALL_GRAMMAR_KB[0]!;

  const [picks, setPicks] = useState<Record<string, string>>({});
  const isMastered = evidence.completedGrammarIds.includes(topic.id);

  return (
    <div className="space-y-3 text-xs">
      {/* 18 Grammar Category Filter Strip */}
      <div className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
        {GRAMMAR_18_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setCat(c.id);
              const first = ALL_GRAMMAR_KB.find((t) => grammarTopicMatchesCategory(t, c.id));
              if (first) setSelectedId(first.id);
            }}
            className={cn(
              "shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors",
              cat === c.id
                ? "border-violet-400 bg-violet-500/30 text-white"
                : "border-white/12 bg-white/5 text-[#9AA7BD] hover:text-white",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Topic Selector */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {filtered.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedId(t.id)}
            className={cn(
              "shrink-0 cursor-pointer rounded-xl border px-2.5 py-1 text-[11px] font-semibold",
              t.id === topic.id
                ? "border-sky-400 bg-sky-500/25 text-[#F4F7FB]"
                : "border-white/10 bg-white/5 text-[#9AA7BD]",
            )}
          >
            {t.level} · {t.englishTranslation}
          </button>
        ))}
      </div>

      {/* Structured 12-Field Grammar Lesson Card */}
      <div className="max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-violet-400/25 bg-black/35 p-3.5 pr-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="rounded-full bg-violet-500/30 px-2 py-0.5 font-heading text-[10px] font-bold text-violet-200">
              {topic.level} · Reviewed Grammar
            </span>
            <h3 className="mt-1 font-heading text-lg font-semibold text-[#F4F7FB]">
              {topic.titleDe}
            </h3>
            <p className="text-[11px] text-[#38BDF8]">{topic.englishTranslation}</p>
          </div>
          {isMastered && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
              <CheckCircle2Icon className="size-3" aria-hidden />
              Mastered
            </span>
          )}
        </div>

        <p className="leading-relaxed text-[#DCE7F8]">{topic.explanation}</p>

        <div className="rounded-xl border border-sky-400/25 bg-sky-500/10 p-2.5 font-mono text-[11px] text-sky-200">
          <strong>Structure:</strong> {topic.sentenceStructure}
        </div>

        {/* Examples */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold tracking-wider text-[#D7B56D] uppercase">
            Examples
          </p>
          {topic.examplesDe.map((ex, i) => (
            <div key={ex} className="flex items-start justify-between gap-2 rounded-lg bg-white/5 p-2">
              <div>
                <p lang="de" className="font-semibold text-[#F4F7FB]">
                  {ex}
                </p>
                <p className="text-[11px] text-[#9AA7BD]">{topic.examplesEn[i]}</p>
              </div>
              <button
                type="button"
                onClick={() => AudioManager.speakGerman(ex)}
                aria-label="Listen to German example"
                className="grid size-7 shrink-0 place-items-center rounded-full border border-white/15 bg-white/5 text-[#38BDF8]"
              >
                <Volume2Icon className="size-3.5" aria-hidden />
              </button>
            </div>
          ))}
        </div>

        {/* Common Mistakes */}
        {topic.commonMistakes.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold tracking-wider text-rose-300 uppercase">
              Common Mistakes to Avoid
            </p>
            {topic.commonMistakes.map((m) => (
              <div key={m.wrong} className="rounded-lg border border-rose-400/20 bg-rose-500/8 p-2">
                <p className="text-rose-300 line-through">{m.wrong}</p>
                <p className="font-semibold text-emerald-300">✓ {m.right}</p>
                <p className="mt-0.5 text-[10px] text-[#9AA7BD]">{m.why}</p>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Graded Practice Exercises */}
        <div className="space-y-2 border-t border-white/10 pt-2.5">
          <p className="text-[10px] font-semibold tracking-wider text-[#38BDF8] uppercase">
            Interactive Mastery Drill
          </p>
          {topic.exercises.map((ex) => {
            const pick = picks[ex.id];
            const right = pick === ex.answer;
            return (
              <div key={ex.id} className="space-y-1.5 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <p className="text-[11px] text-[#9AA7BD]">{ex.promptEn}</p>
                <p lang="de" className="font-heading text-sm font-semibold text-[#F4F7FB]">
                  {ex.sentenceDe}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ex.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setPicks((prev) => ({ ...prev, [ex.id]: opt }));
                        const ok = opt === ex.answer;
                        AudioManager.playCue(ok ? "correct" : "error");
                        onRecordResult("grammar", topic.id, ok, topic.mistakeCategories[0]);
                      }}
                      className={cn(
                        "cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
                        pick === opt
                          ? opt === ex.answer
                            ? "border-emerald-400 bg-emerald-500/30 text-white"
                            : "border-rose-400 bg-rose-500/30 text-white"
                          : "border-white/15 bg-black/30 text-[#DCE7F8] hover:border-sky-400",
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {pick && (
                  <p className={cn("text-[11px]", right ? "text-emerald-300" : "text-rose-300")}>
                    {right ? "✓ Correct! " : `✗ Answer: ${ex.answer}. `}
                    {ex.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onAskTutor(`Explain ${topic.titleDe} (${topic.level}) with extra examples`)}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-sky-400/45 bg-sky-500/20 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/35"
        >
          <BotIcon className="size-3.5" aria-hidden />
          Ask AI Tutor about {topic.englishTranslation} →
        </button>
      </div>
    </div>
  );
}

/** 4. COMPLETE VOCABULARY ACADEMY STUDIO (Section 8) */
export function VocabularyStudioPanel({
  evidence,
  onRecordResult,
  onAskTutor,
}: {
  evidence: EvidenceMasteryState;
  onRecordResult: (kind: "vocab", id: string, correct: boolean) => void;
  onAskTutor: (context: string) => void;
}) {
  const [cefr, setCefr] = useState<CefrLevel | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [quizGuess, setQuizGuess] = useState<Record<string, string>>({});

  const words = ACADEMY_VOCABULARY.filter((w) => {
    const matchLevel = cefr === "ALL" || w.cefrLevel === cefr;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      w.german.toLowerCase().includes(q) ||
      w.english.toLowerCase().includes(q) ||
      w.collectionId.toLowerCase().includes(q);
    return matchLevel && matchQ;
  });

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search German or English word…"
          aria-label="Search vocabulary"
          className="h-8 flex-1 rounded-full border border-white/15 bg-black/40 px-3 text-xs text-[#F4F7FB] placeholder:text-[#9AA7BD] focus:border-sky-400 focus:outline-none"
        />
        {(["ALL", ...ALL_CEFR_LEVELS] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setCefr(l)}
            className={cn(
              "cursor-pointer rounded-full border px-2 py-1 text-[10px] font-bold",
              cefr === l
                ? "border-sky-400 bg-sky-500/25 text-white"
                : "border-white/12 bg-white/5 text-[#9AA7BD]",
            )}
          >
            {l}
          </button>
        ))}
      </div>

      <p className="text-[11px] text-[#9AA7BD]">
        Showing {words.length} reviewed entries across {VOCABULARY_COLLECTIONS.length} CEFR
        collections · {evidence.masteredVocabIds.length} mastered via quiz.
      </p>

      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {words.slice(0, 18).map((w) => {
          const guess = quizGuess[w.id];
          const mastered = evidence.masteredVocabIds.includes(w.id);
          return (
            <li key={w.id} className="rounded-xl border border-white/12 bg-black/35 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold text-[#38BDF8] uppercase">
                    {w.cefrLevel} · {w.partOfSpeech} · {w.pronunciation}
                  </span>
                  <p lang="de" className="font-heading text-base font-semibold text-[#F4F7FB]">
                    {w.article ? `${w.article} ` : ""}
                    {w.german}{" "}
                    <span className="font-sans text-xs font-normal text-[#D7B56D]">
                      — {w.english}
                    </span>
                  </p>
                  {w.plural && (
                    <p lang="de" className="text-[10px] text-[#9AA7BD]">
                      Plural: {w.plural}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {mastered && <CheckCircle2Icon className="size-4 text-emerald-400" aria-hidden />}
                  <button
                    type="button"
                    onClick={() =>
                      AudioManager.speakGerman(
                        `${w.article ? `${w.article} ` : ""}${w.german}. ${w.exampleDe}`,
                      )
                    }
                    aria-label={`Pronounce ${w.german}`}
                    className="grid size-7 place-items-center rounded-full border border-sky-400/35 bg-sky-500/15 text-sky-300"
                  >
                    <Volume2Icon className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>

              <p lang="de" className="mt-1.5 text-[11px] italic text-[#DCE7F8]">
                “{w.exampleDe}”
              </p>
              <p className="text-[10px] text-[#9AA7BD]">{w.exampleEn}</p>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                {w.article ? (
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-[#9AA7BD]">Article quiz:</span>
                    {(["der", "die", "das"] as const).map((art) => (
                      <button
                        key={art}
                        type="button"
                        onClick={() => {
                          setQuizGuess((p) => ({ ...p, [w.id]: art }));
                          const ok = art === w.article;
                          AudioManager.playCue(ok ? "correct" : "error");
                          onRecordResult("vocab", w.id, ok);
                        }}
                        className={cn(
                          "cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-bold",
                          guess === art
                            ? art === w.article
                              ? "border-emerald-400 bg-emerald-500/30 text-white"
                              : "border-rose-400 bg-rose-500/30 text-white"
                            : "border-white/15 bg-white/5 text-[#DCE7F8]",
                        )}
                      >
                        {art}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => onAskTutor(`Teach me how to use '${w.german}' (${w.english}) in conversation`)}
                  className="cursor-pointer text-[10px] font-semibold text-[#38BDF8] hover:underline"
                >
                  Ask AI Tutor →
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 5. 5-MODE CONTEXTUAL AI TUTOR CONSOLE (Section 9) */
export function TutorStudioPanel({
  mode,
  onChangeMode,
  initialContext,
  onSpeakReply,
  onRecordMistake,
}: {
  mode: "learning" | "immersion" | "grammar" | "vocabulary" | "exam";
  onChangeMode: (m: "learning" | "immersion" | "grammar" | "vocabulary" | "exam") => void;
  initialContext?: string;
  onSpeakReply: (lineDe: string) => void;
  onRecordMistake: (cat: string) => void;
}) {
  const [input, setInput] = useState(initialContext ?? "");
  const [history, setHistory] = useState<
    { role: "user" | "tutor"; de: string; en?: string }[]
  >([
    {
      role: "tutor",
      de: "Hallo! Ich bin dein persönlicher DeutschAI-Tutor. Schreib mir einen deutschen Satz oder frag nach Grammatik, Vokabeln oder Prüfungen!",
      en: "Choose any of the 5 modes below (Learning, Immersion, Grammar, Vocabulary, Exam) and type a German sentence or question.",
    },
  ]);

  const sendMessage = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const res = analyzeGermanInput(clean, mode);
    if (res.detectedMistake) onRecordMistake(res.detectedMistake);
    setHistory((prev) => [
      ...prev,
      { role: "user", de: clean },
      { role: "tutor", de: res.replyDe, en: res.feedbackEn },
    ]);
    onSpeakReply(res.replyDe);
    AudioManager.speakGerman(res.replyDe);
    setInput("");
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
        {(
          [
            { id: "learning", label: "Learning" },
            { id: "immersion", label: "Immersion" },
            { id: "grammar", label: "Grammar" },
            { id: "vocabulary", label: "Vocabulary" },
            { id: "exam", label: "Exam Prep" },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onChangeMode(m.id)}
            className={cn(
              "shrink-0 cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold",
              mode === m.id
                ? "border-sky-400 bg-sky-500/25 text-white"
                : "border-white/15 bg-white/5 text-[#9AA7BD]",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="max-h-52 space-y-2 overflow-y-auto rounded-2xl border border-white/10 bg-black/35 p-3">
        {history.map((msg, i) => (
          <div
            key={i}
            className={cn(
              "rounded-xl p-2.5",
              msg.role === "user"
                ? "ml-6 border border-sky-400/30 bg-sky-500/15 text-[#F4F7FB]"
                : "mr-4 border border-violet-400/25 bg-white/6 text-[#F4F7FB]",
            )}
          >
            <p lang="de" className="font-medium">
              {msg.de}
            </p>
            {msg.en && <p className="mt-1 text-[11px] text-[#9AA7BD]">{msg.en}</p>}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1">
        {[
          "Ich will ein Kaffee",
          "Erkläre Akkusativ",
          "Ich lerne Deutsch, weil ich kann reisen",
        ].map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={() => sendMessage(sample)}
            className="cursor-pointer rounded-full border border-white/12 bg-white/5 px-2.5 py-0.5 text-[10px] text-[#DCE7F8] hover:border-sky-400"
          >
            Try: “{sample}”
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type German sentence or grammar question…"
          aria-label="Message AI Tutor"
          className="h-9 flex-1 rounded-full border border-white/15 bg-black/45 px-3.5 text-xs text-[#F4F7FB] placeholder:text-[#9AA7BD] focus:border-sky-400 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send to AI Tutor"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] text-white"
        >
          <SendIcon className="size-4" aria-hidden />
        </button>
      </form>
    </div>
  );
}

/** 6. PURPOSEFUL LEARNING GLOBE PROGRESSION DOSSIER (Section 10) */
export function GlobeDossierPanel({
  satellite,
  evidence,
  onJump,
}: {
  satellite: GlobeSatelliteNode;
  evidence: EvidenceMasteryState;
  onJump: (dest: StudioDestination) => void;
}) {
  const destMap: Record<string, StudioDestination> = {
    grammar: "grammar",
    vocabulary: "vocab",
    speaking: "speaking",
    listening: "listening",
    reading: "reading",
    writing: "writing",
  };
  const targetDest = destMap[satellite.key] ?? "academy";

  return (
    <div className="space-y-3 rounded-2xl border border-amber-400/25 bg-black/35 p-3.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-[#D7B56D] uppercase">
          <SparklesIcon className="size-3" aria-hidden />
          Skill Progression Region
        </span>
        <span className="font-heading text-base font-bold text-[#38BDF8] tabular-nums">
          {satellite.percent}% Mastery
        </span>
      </div>
      <h3 className="font-heading text-xl font-semibold text-[#F4F7FB]">{satellite.label}</h3>
      <p className="text-[11px] leading-relaxed text-[#DCE7F8]">{satellite.detail}</p>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <p className="text-[10px] text-[#9AA7BD]">Verified Assessments</p>
          <p className="mt-0.5 font-semibold text-emerald-300">
            {evidence.completedGrammarIds.length +
              evidence.masteredVocabIds.length +
              evidence.completedSkillIds.length}{" "}
            completed
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
          <p className="text-[10px] text-[#9AA7BD]">Next Milestone</p>
          <p className="mt-0.5 font-semibold text-[#D7B56D]">
            Reach {Math.min(100, satellite.percent + 20)}% {satellite.label}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onJump(targetDest)}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] py-2 text-xs font-semibold text-white"
      >
        Launch Recommended {satellite.label} Practice
        <ArrowRightIcon className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** 7. 4-SKILL INTERACTIVE PRACTICE STUDIO (Section 11 — Speaking, Listening, Reading, Writing) */
export function FourSkillsStudioPanel({
  skill,
  onSelectSkill,
  onRecordResult,
}: {
  skill: "speaking" | "listening" | "reading" | "writing";
  onSelectSkill: (s: "speaking" | "listening" | "reading" | "writing") => void;
  onRecordResult: (kind: "skill", id: string, correct: boolean) => void;
}) {
  const activities = FOUR_SKILL_ACTIVITIES.filter((a) => a.skill === skill);
  const [actIdx, setActIdx] = useState(0);
  const act = activities[actIdx % Math.max(activities.length, 1)] ?? FOUR_SKILL_ACTIVITIES[0]!;
  const [picked, setPicked] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [writeReport, setWriteReport] = useState<{ score: number; feedback: string } | null>(null);

  const skillMeta = [
    { id: "speaking" as const, label: "Speaking", icon: MicIcon },
    { id: "listening" as const, label: "Listening", icon: HeadphonesIcon },
    { id: "reading" as const, label: "Reading", icon: BookOpenIcon },
    { id: "writing" as const, label: "Writing", icon: PenLineIcon },
  ];

  const checkWriting = () => {
    const lower = draft.toLowerCase();
    const hits = (act.rubricKeywords ?? []).filter((kw) => lower.includes(kw)).length;
    const analysis = analyzeGermanInput(draft, "exam");
    const score = Math.min(100, Math.max(40, hits * 25 + (draft.trim().length > 35 ? 25 : 0)));
    setWriteReport({
      score,
      feedback: `${analysis.replyDe} (${analysis.feedbackEn})`,
    });
    AudioManager.playCue(score >= 70 ? "correct" : "select");
    onRecordResult("skill", act.id, score >= 70);
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-4 gap-1">
        {skillMeta.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectSkill(s.id);
                setActIdx(0);
                setPicked(null);
                setWriteReport(null);
              }}
              className={cn(
                "flex cursor-pointer items-center justify-center gap-1 rounded-xl border py-1.5 text-[11px] font-semibold",
                skill === s.id
                  ? "border-sky-400 bg-sky-500/25 text-white"
                  : "border-white/12 bg-white/5 text-[#9AA7BD]",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-2.5 rounded-2xl border border-sky-400/25 bg-black/35 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#D7B56D] px-2 py-0.5 font-heading text-[10px] font-bold text-[#0B0E14]">
            {act.cefr} · {act.skill.toUpperCase()}
          </span>
          {activities.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setActIdx((i) => i + 1);
                setPicked(null);
              }}
              className="cursor-pointer text-[11px] font-semibold text-[#38BDF8] hover:underline"
            >
              Next Exercise →
            </button>
          )}
        </div>

        <h3 className="font-heading text-base font-semibold text-[#F4F7FB]">{act.title}</h3>
        <p className="text-[11px] text-[#9AA7BD]">{act.instruction}</p>

        {/* Audio / Passage Box */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold tracking-wider text-[#38BDF8] uppercase">
              {act.skill === "listening" ? "German Audio Track" : "German Material"}
            </span>
            <button
              type="button"
              onClick={() => AudioManager.speakGerman(act.germanText)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200"
            >
              <Volume2Icon className="size-3" aria-hidden />
              Play German Audio
            </button>
          </div>
          <p lang="de" className="mt-2 leading-relaxed text-[#F4F7FB]">
            {act.germanText}
          </p>
          <p className="mt-1 text-[10px] text-[#9AA7BD]">{act.englishSupport}</p>
        </div>

        {act.highlightedWords && (
          <div className="flex flex-wrap gap-1.5">
            {act.highlightedWords.map((hw) => (
              <span
                key={hw.de}
                className="rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[10px] text-violet-200"
              >
                <strong lang="de">{hw.de}</strong>: {hw.en}
              </span>
            ))}
          </div>
        )}

        <p className="font-semibold text-[#D7B56D]">{act.question}</p>

        {act.options ? (
          <div className="space-y-1.5">
            {act.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setPicked(opt);
                  const ok = opt === act.answer;
                  AudioManager.playCue(ok ? "correct" : "error");
                  onRecordResult("skill", act.id, ok);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] font-medium",
                  picked === opt
                    ? opt === act.answer
                      ? "border-emerald-400 bg-emerald-500/25 text-white"
                      : "border-rose-400 bg-rose-500/25 text-white"
                    : "border-white/15 bg-white/5 text-[#DCE7F8] hover:border-sky-400",
                )}
              >
                <span>{opt}</span>
                {picked === opt &&
                  (opt === act.answer ? (
                    <CheckCircle2Icon className="size-4 text-emerald-300" aria-hidden />
                  ) : (
                    <XCircleIcon className="size-4 text-rose-300" aria-hidden />
                  ))}
              </button>
            ))}
            {picked && (
              <p className="rounded-lg bg-white/5 p-2 text-[11px] text-sky-200">
                {act.explanation}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Sehr geehrte Damen und Herren, ich möchte meinen Termin bitte verschieben…"
              aria-label="German writing composition"
              className="w-full rounded-xl border border-white/15 bg-black/45 p-2.5 text-xs text-[#F4F7FB] placeholder:text-[#9AA7BD] focus:border-sky-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={checkWriting}
              disabled={!draft.trim()}
              className="w-full cursor-pointer rounded-full bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Evaluate German Writing
            </button>
            {writeReport && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/12 p-2.5 text-[11px] text-emerald-200">
                <strong>Score: {writeReport.score}%</strong> — {writeReport.feedback}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
