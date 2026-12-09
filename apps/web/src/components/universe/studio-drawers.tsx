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
              "min-h-10 shrink-0 cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors",
              d.id === b.id
                ? "border-[#34D399] bg-[#10B981]/25 text-[#F5F7F2]"
                : "border-[#34D399]/20 bg-white/5 text-[#A5C4B8] hover:text-white",
            )}
          >
            {d.nameDe}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#34D399]/25 bg-[#081A14]/85 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#EAC36F] px-2.5 py-0.5 font-heading text-[11px] font-bold text-[#0A1C16]">
            {b.cefr} · {b.districtEn}
          </span>
          <span className="text-xs font-medium text-[#5EEAD4]">{b.nameEn}</span>
        </div>
        <h3 className="mt-2 font-heading text-lg font-semibold text-[#F5F7F2]">{b.nameDe}</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#D8F3E8]">{b.purpose}</p>

        <div className="mt-3 space-y-1.5">
          <p className="text-[11px] font-semibold tracking-wider text-[#EAC36F] uppercase">
            Learning Objectives
          </p>
          <ul className="space-y-1.5 text-xs text-[#A5C4B8]">
            {b.learningObjectives.map((obj) => (
              <li key={obj} className="flex items-start gap-1.5">
                <CheckCircle2Icon className="mt-0.5 size-3.5 shrink-0 text-[#34D399]" aria-hidden />
                <span>{obj}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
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
              className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#34D399]/25 bg-[#132E25]/80 px-3 text-left text-xs font-semibold text-[#F5F7F2] transition-colors hover:border-[#34D399] hover:bg-[#173C30]"
            >
              <span className="truncate">{act.label}</span>
              <ArrowRightIcon className="size-3.5 shrink-0 text-[#5EEAD4]" aria-hidden />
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
    <div className="space-y-4 text-xs">
      {/* Thumb-Friendly CEFR Level Selector (All >= 40px) */}
      <div className="space-y-2">
        <div className="grid grid-cols-6 gap-1.5">
          {ALL_CEFR_LEVELS.map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onSelectLevel(l)}
              className={cn(
                "min-h-10 cursor-pointer rounded-xl border font-heading text-xs font-bold transition-colors",
                l === level
                  ? "border-[#EAC36F] bg-[#EAC36F] text-[#0A1C16] shadow-sm"
                  : "border-[#34D399]/20 bg-[#0D231B] text-[#A5C4B8] hover:border-[#34D399]/50 hover:text-white",
              )}
            >
              {l}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#34D399]/25 bg-[#081A14]/85 px-3 py-2">
          <div className="flex items-center gap-3 text-xs">
            <span>
              <strong className="font-heading text-sm text-[#5EEAD4]">{levelCourses.length}</strong>{" "}
              <span className="text-[#A5C4B8]">Courses</span>
            </span>
            <span>
              <strong className="font-heading text-sm text-[#EAC36F]">{readyCount}</strong>{" "}
              <span className="text-[#A5C4B8]">Interactive</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#34D399]/40 bg-[#10B981]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#5EEAD4]">
            <ShieldCheckIcon className="size-3" aria-hidden />
            {validation.valid ? "Reviewed Curriculum" : `${validation.issues.length} Issues`}
          </span>
        </div>
      </div>

      {/* Full Smooth-Scrolling Course List (No cramped inner scroll trap!) */}
      <ul className="space-y-3">
        {levelCourses.map((c) => (
          <li
            key={c.id}
            className="rounded-2xl border border-[#34D399]/22 bg-[#0D231B]/90 p-3.5 transition-colors hover:border-[#EAC36F]/55"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-heading text-sm font-semibold text-[#F5F7F2]">
                  {c.order}. {c.title}
                </p>
                <p lang="de" className="text-xs text-[#5EEAD4]">
                  {c.titleDe}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[#EAC36F]/35 bg-[#EAC36F]/15 px-2.5 py-0.5 text-[10px] font-semibold text-[#EAC36F] uppercase">
                {c.status === "ready" ? "Ready" : "Guided"}
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#A5C4B8]">{c.summary}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (c.linkedGrammarId) {
                    onJump("grammar", c.linkedGrammarId);
                  } else {
                    onJump("tutor", `Teach me Lesson ${c.order}: ${c.title} (${c.level}) step by step with examples and a quick exercise`);
                  }
                }}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-3.5 text-xs font-bold text-[#071712] hover:opacity-95"
              >
                Start Lesson {c.order} →
              </button>
              <button
                type="button"
                onClick={() => onJump("tutor", `Practice ${c.title} (${c.level}) with AI Tutor`)}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#34D399]/35 bg-[#132E25] px-3 text-xs font-semibold text-[#D8F3E8] hover:border-[#5EEAD4]"
              >
                <BotIcon className="size-3.5 text-[#5EEAD4]" aria-hidden />
                AI Tutor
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
    <div className="space-y-3.5 text-xs">
      {/* 18 Grammar Category Filter Strip */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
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
              "min-h-10 shrink-0 cursor-pointer rounded-full border px-3.5 text-xs font-semibold transition-colors",
              cat === c.id
                ? "border-[#EAC36F] bg-[#EAC36F]/25 text-[#F5F7F2]"
                : "border-[#34D399]/20 bg-[#0D231B] text-[#A5C4B8] hover:text-white",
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
              "min-h-10 shrink-0 cursor-pointer rounded-xl border px-3 text-xs font-semibold transition-colors",
              t.id === topic.id
                ? "border-[#34D399] bg-[#10B981]/25 text-[#F5F7F2]"
                : "border-[#34D399]/18 bg-[#0D231B]/80 text-[#A5C4B8] hover:text-white",
            )}
          >
            {t.level} · {t.englishTranslation}
          </button>
        ))}
      </div>

      {/* Structured 12-Field Grammar Lesson Card (Full smooth scroll — no cramped inner box!) */}
      <div className="space-y-4 rounded-2xl border border-[#34D399]/25 bg-[#081A14]/88 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="rounded-full bg-[#EAC36F]/20 px-2.5 py-0.5 font-heading text-[11px] font-bold text-[#EAC36F]">
              {topic.level} · Reviewed Grammar
            </span>
            <h3 className="mt-1.5 font-heading text-xl font-semibold text-[#F5F7F2]">
              {topic.titleDe}
            </h3>
            <p className="text-xs text-[#5EEAD4]">{topic.englishTranslation}</p>
          </div>
          {isMastered && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2Icon className="size-3.5" aria-hidden />
              Mastered
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-[#D8F3E8] sm:text-sm">{topic.explanation}</p>

        <div className="rounded-xl border border-[#34D399]/25 bg-[#10B981]/10 p-3 font-mono text-xs text-[#5EEAD4]">
          <strong>Structure:</strong> {topic.sentenceStructure}
        </div>

        {/* Examples */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold tracking-wider text-[#EAC36F] uppercase">
            Examples
          </p>
          {topic.examplesDe.map((ex, i) => (
            <div key={ex} className="flex items-center justify-between gap-2 rounded-xl bg-white/5 p-3">
              <div>
                <p lang="de" className="text-sm font-semibold text-[#F5F7F2]">
                  {ex}
                </p>
                <p className="text-xs text-[#A5C4B8]">{topic.examplesEn[i]}</p>
              </div>
              <button
                type="button"
                onClick={() => AudioManager.speakGerman(ex)}
                aria-label="Listen to German example"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#34D399]/35 bg-[#132E25] text-[#5EEAD4] hover:border-[#5EEAD4]"
              >
                <Volume2Icon className="size-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>

        {/* Common Mistakes */}
        {topic.commonMistakes.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold tracking-wider text-rose-300 uppercase">
              Common Mistakes to Avoid
            </p>
            {topic.commonMistakes.map((m) => (
              <div key={m.wrong} className="rounded-xl border border-rose-400/20 bg-rose-500/8 p-3">
                <p className="text-rose-300 line-through">{m.wrong}</p>
                <p className="font-semibold text-emerald-300">✓ {m.right}</p>
                <p className="mt-1 text-xs text-[#A5C4B8]">{m.why}</p>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Graded Practice Exercises */}
        <div className="space-y-3 border-t border-[#34D399]/20 pt-3">
          <p className="text-[11px] font-semibold tracking-wider text-[#5EEAD4] uppercase">
            Interactive Mastery Drill
          </p>
          {topic.exercises.map((ex) => {
            const pick = picks[ex.id];
            const right = pick === ex.answer;
            return (
              <div key={ex.id} className="space-y-2 rounded-xl border border-[#34D399]/20 bg-white/5 p-3">
                <p className="text-xs text-[#A5C4B8]">{ex.promptEn}</p>
                <p lang="de" className="font-heading text-base font-semibold text-[#F5F7F2]">
                  {ex.sentenceDe}
                </p>
                <div className="flex flex-wrap gap-2">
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
                        "min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-semibold transition-colors",
                        pick === opt
                          ? opt === ex.answer
                            ? "border-emerald-400 bg-emerald-500/30 text-white"
                            : "border-rose-400 bg-rose-500/30 text-white"
                          : "border-[#34D399]/25 bg-[#0A1C16] text-[#D8F3E8] hover:border-[#EAC36F]",
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {pick && (
                  <p className={cn("text-xs", right ? "text-emerald-300" : "text-rose-300")}>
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
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-xs font-bold text-[#071712] hover:opacity-95"
        >
          <BotIcon className="size-4" aria-hidden />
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
    <div className="space-y-3.5 text-xs">
      <div className="space-y-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search German or English word…"
          aria-label="Search vocabulary"
          className="min-h-11 w-full rounded-2xl border border-[#34D399]/25 bg-[#081A14]/90 px-4 text-sm text-[#F5F7F2] placeholder:text-[#A5C4B8] focus:border-[#34D399] focus:outline-none"
        />
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(["ALL", ...ALL_CEFR_LEVELS] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setCefr(l)}
              className={cn(
                "min-h-10 shrink-0 cursor-pointer rounded-xl border px-3 text-xs font-bold",
                cefr === l
                  ? "border-[#34D399] bg-[#10B981] text-[#071712]"
                  : "border-[#34D399]/20 bg-[#0D231B] text-[#A5C4B8]",
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-[#A5C4B8]">
        Showing {words.length} reviewed entries across {VOCABULARY_COLLECTIONS.length} CEFR
        collections · {evidence.masteredVocabIds.length} mastered via quiz.
      </p>

      <ul className="space-y-3">
        {words.slice(0, 18).map((w) => {
          const guess = quizGuess[w.id];
          const mastered = evidence.masteredVocabIds.includes(w.id);
          return (
            <li key={w.id} className="rounded-2xl border border-[#34D399]/22 bg-[#081A14]/88 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-[#5EEAD4] uppercase">
                    {w.cefrLevel} · {w.partOfSpeech} · {w.pronunciation}
                  </span>
                  <p lang="de" className="mt-0.5 font-heading text-base font-semibold text-[#F5F7F2]">
                    {w.article ? `${w.article} ` : ""}
                    {w.german}{" "}
                    <span className="font-sans text-xs font-normal text-[#EAC36F]">
                      — {w.english}
                    </span>
                  </p>
                  {w.plural && (
                    <p lang="de" className="text-xs text-[#A5C4B8]">
                      Plural: {w.plural}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {mastered && <CheckCircle2Icon className="size-4 text-emerald-400" aria-hidden />}
                  <button
                    type="button"
                    onClick={() =>
                      AudioManager.speakGerman(
                        `${w.article ? `${w.article} ` : ""}${w.german}. ${w.exampleDe}`,
                      )
                    }
                    aria-label={`Pronounce ${w.german}`}
                    className="grid size-10 cursor-pointer place-items-center rounded-full border border-[#34D399]/35 bg-[#132E25] text-[#5EEAD4]"
                  >
                    <Volume2Icon className="size-4" aria-hidden />
                  </button>
                </div>
              </div>

              <p lang="de" className="mt-2 text-xs italic text-[#D8F3E8]">
                “{w.exampleDe}”
              </p>
              <p className="text-xs text-[#A5C4B8]">{w.exampleEn}</p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {w.article ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-[#A5C4B8]">Article:</span>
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
                          "min-h-10 cursor-pointer rounded-xl border px-3 text-xs font-bold",
                          guess === art
                            ? art === w.article
                              ? "border-emerald-400 bg-emerald-500/30 text-white"
                              : "border-rose-400 bg-rose-500/30 text-white"
                            : "border-[#34D399]/25 bg-[#0D231B] text-[#D8F3E8]",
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
                  className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border border-[#34D399]/30 bg-[#132E25] px-3 text-xs font-semibold text-[#5EEAD4] hover:border-[#5EEAD4]"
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
    <div className="space-y-4 rounded-2xl border border-[#EAC36F]/30 bg-[#081A14]/90 p-4 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#EAC36F] uppercase">
          <SparklesIcon className="size-3.5" aria-hidden />
          Skill Progression
        </span>
        <span className="font-heading text-lg font-bold text-[#5EEAD4] tabular-nums">
          {satellite.percent}% Mastery
        </span>
      </div>
      <h3 className="font-heading text-xl font-semibold text-[#F5F7F2]">{satellite.label}</h3>
      <p className="text-xs leading-relaxed text-[#D8F3E8]">{satellite.detail}</p>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-[#34D399]/20 bg-[#0D231B] p-3">
          <p className="text-[11px] text-[#A5C4B8]">Verified Assessments</p>
          <p className="mt-1 font-heading text-base font-bold text-[#5EEAD4]">
            {evidence.completedGrammarIds.length +
              evidence.masteredVocabIds.length +
              evidence.completedSkillIds.length}{" "}
            completed
          </p>
        </div>
        <div className="rounded-xl border border-[#34D399]/20 bg-[#0D231B] p-3">
          <p className="text-[11px] text-[#A5C4B8]">Next Milestone</p>
          <p className="mt-1 font-heading text-base font-bold text-[#EAC36F]">
            {Math.min(100, satellite.percent + 20)}% {satellite.label}
          </p>
        </div>
      </div>

      {/* Quick Jump to Any Skill Area */}
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { id: "grammar", label: "Grammar Drills" },
            { id: "vocab", label: "Vocabulary Quiz" },
            { id: "speaking", label: "Speaking Studio" },
            { id: "listening", label: "Listening Lab" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onJump(item.id)}
            className="min-h-10 cursor-pointer rounded-xl border border-[#34D399]/25 bg-[#132E25] px-3 text-xs font-semibold text-[#D8F3E8] hover:border-[#EAC36F]"
          >
            {item.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onJump(targetDest)}
        className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#059669] px-4 text-sm font-bold text-[#071712] shadow-md hover:opacity-95"
      >
        Practice {satellite.label} Now
        <ArrowRightIcon className="size-4" aria-hidden />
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
    <div className="space-y-3.5 text-xs">
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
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
                "flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition-colors",
                skill === s.id
                  ? "border-[#34D399] bg-[#10B981]/25 text-[#F5F7F2]"
                  : "border-[#34D399]/20 bg-[#0D231B] text-[#A5C4B8] hover:text-white",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              {s.label}
            </button>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl border border-[#34D399]/25 bg-[#081A14]/88 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-full bg-[#EAC36F] px-2.5 py-0.5 font-heading text-[11px] font-bold text-[#0A1C16]">
            {act.cefr} · {act.skill.toUpperCase()}
          </span>
          {activities.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setActIdx((i) => i + 1);
                setPicked(null);
              }}
              className="min-h-10 cursor-pointer rounded-xl px-2.5 text-xs font-semibold text-[#5EEAD4] hover:underline"
            >
              Next Exercise →
            </button>
          )}
        </div>

        <h3 className="font-heading text-base font-semibold text-[#F5F7F2]">{act.title}</h3>
        <p className="text-xs text-[#A5C4B8]">{act.instruction}</p>

        {/* Audio / Passage Box */}
        <div className="rounded-xl border border-[#34D399]/20 bg-white/5 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#5EEAD4] uppercase">
              {act.skill === "listening" ? "German Audio Track" : "German Material"}
            </span>
            <button
              type="button"
              onClick={() => AudioManager.speakGerman(act.germanText)}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#34D399]/40 bg-[#10B981]/20 px-3 text-xs font-semibold text-[#D8F3E8]"
            >
              <Volume2Icon className="size-3.5 text-[#5EEAD4]" aria-hidden />
              Play German Audio
            </button>
          </div>
          <p lang="de" className="mt-2.5 text-sm leading-relaxed text-[#F5F7F2]">
            {act.germanText}
          </p>
          <p className="mt-1.5 text-xs text-[#A5C4B8]">{act.englishSupport}</p>
        </div>

        {act.highlightedWords && (
          <div className="flex flex-wrap gap-1.5">
            {act.highlightedWords.map((hw) => (
              <span
                key={hw.de}
                className="rounded-full border border-[#EAC36F]/35 bg-[#EAC36F]/15 px-2.5 py-1 text-xs text-[#EAC36F]"
              >
                <strong lang="de">{hw.de}</strong>: {hw.en}
              </span>
            ))}
          </div>
        )}

        <p className="text-sm font-semibold text-[#EAC36F]">{act.question}</p>

        {act.options ? (
          <div className="space-y-2">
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
                  "flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 text-left text-xs font-semibold",
                  picked === opt
                    ? opt === act.answer
                      ? "border-emerald-400 bg-emerald-500/25 text-white"
                      : "border-rose-400 bg-rose-500/25 text-white"
                    : "border-[#34D399]/25 bg-[#0D231B] text-[#D8F3E8] hover:border-[#EAC36F]",
                )}
              >
                <span>{opt}</span>
                {picked === opt &&
                  (opt === act.answer ? (
                    <CheckCircle2Icon className="size-4 shrink-0 text-emerald-300" aria-hidden />
                  ) : (
                    <XCircleIcon className="size-4 shrink-0 text-rose-300" aria-hidden />
                  ))}
              </button>
            ))}
            {picked && (
              <p className="rounded-xl bg-white/5 p-3 text-xs text-[#5EEAD4]">
                {act.explanation}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <textarea
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Sehr geehrte Damen und Herren, ich möchte meinen Termin bitte verschieben…"
              aria-label="German writing composition"
              className="w-full rounded-xl border border-[#34D399]/25 bg-[#0A1C16] p-3 text-sm text-[#F5F7F2] placeholder:text-[#A5C4B8] focus:border-[#34D399] focus:outline-none"
            />
            <button
              type="button"
              onClick={checkWriting}
              disabled={!draft.trim()}
              className="min-h-11 w-full cursor-pointer rounded-2xl bg-gradient-to-r from-[#10B981] to-[#059669] text-xs font-bold text-[#071712] disabled:opacity-40"
            >
              Evaluate German Writing
            </button>
            {writeReport && (
              <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/12 p-3 text-xs text-emerald-200">
                <strong>Score: {writeReport.score}%</strong> — {writeReport.feedback}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
