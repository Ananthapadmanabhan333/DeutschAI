"use client";

import {
  CheckCircle2Icon,
  CoffeeIcon,
  MapPinIcon,
  SparklesIcon,
  StarIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { useState } from "react";

import { AudioManager } from "@/lib/universe";
import { cn } from "@/lib/utils";

export interface DailyMissionSpec {
  id: string;
  title: string;
  titleDe: string;
  location: string;
  cefr: "A1" | "A2" | "B1";
  xpReward: number;
  vocab: readonly {
    article: "der" | "die" | "das";
    word: string;
    meaning: string;
    plural: string;
  }[];
  waiterLineDe: string;
  waiterLineEn: string;
  listeningQuestion: string;
  listeningOptions: readonly string[];
  listeningAnswerIdx: number;
  orderPrompt: string;
  orderOptions: readonly { de: string; feedback: string; correct: boolean }[];
  dialogueLineDe: string;
  dialogueOptions: readonly { de: string; en: string; correct: boolean; feedback: string }[];
  assessmentQuestion: string;
  assessmentOptions: readonly string[];
  assessmentAnswerIdx: number;
  assessmentExplanation: string;
}

export const DAILY_MISSIONS: readonly DailyMissionSpec[] = [
  {
    id: "mission-order-coffee",
    title: "Order a coffee in German",
    titleDe: "Einen Kaffee bestellen",
    location: "Berlin Café am Markt",
    cefr: "A1",
    xpReward: 100,
    vocab: [
      { article: "der", word: "Kaffee", meaning: "coffee", plural: "die Kaffees" },
      { article: "die", word: "Hafermilch", meaning: "oat milk", plural: "—" },
      { article: "der", word: "Apfelstrudel", meaning: "apple strudel", plural: "die Apfelstrudel" },
      { article: "die", word: "Rechnung", meaning: "bill / check", plural: "die Rechnungen" },
      { article: "das", word: "Trinkgeld", meaning: "tip", plural: "die Trinkgelder" },
    ],
    waiterLineDe: "Guten Morgen! Willkommen im Café am Markt. Was darf es heute sein?",
    waiterLineEn: "Good morning! Welcome to Café am Markt. What may I get you today?",
    listeningQuestion: "What is the German waiter asking you?",
    listeningOptions: [
      "What would you like to order today?",
      "Would you like to sit outside on the terrace?",
      "Are you paying by card or cash?",
    ],
    listeningAnswerIdx: 0,
    orderPrompt: "Order a coffee with oat milk politely using Konjunktiv II + masculine Akkusativ:",
    orderOptions: [
      {
        de: "Ich will ein Kaffee mit Hafermilch.",
        feedback: "Too direct ('ich will') and masculine Akkusativ requires 'einen Kaffee'.",
        correct: false,
      },
      {
        de: "Ich hätte gern einen Kaffee mit Hafermilch, bitte.",
        feedback: "Perfekt! Polite Konjunktiv II ('Ich hätte gern') + masculine Akkusativ ('einen Kaffee').",
        correct: true,
      },
      {
        de: "Ich bin einen Kaffee mit Hafermilch.",
        feedback: "'Ich bin' means 'I am'. Use 'Ich hätte gern...' to order politely.",
        correct: false,
      },
    ],
    dialogueLineDe: "Sehr gern! Das macht zusammen 4,80 Euro. Zahlen Sie bar oder mit Karte?",
    dialogueOptions: [
      {
        de: "Mit Karte, bitte. Machen Sie 5 Euro — stimmt so!",
        en: "By card, please. Make it 5 euros — keep the change!",
        correct: true,
        feedback: "Natural German café tipping! 'Stimmt so' is the authentic everyday phrase.",
      },
      {
        de: "Ich fahre morgen nach München.",
        en: "I am travelling to Munich tomorrow.",
        correct: false,
        feedback: "That doesn't answer how you want to pay ('bar oder mit Karte').",
      },
    ],
    assessmentQuestion: "Why do we say 'einen Kaffee' instead of 'ein Kaffee' when ordering?",
    assessmentOptions: [
      "Because 'Kaffee' is masculine (der) and acts as the direct object (Akkusativ).",
      "Because all drinks in German are plural.",
      "Because 'mit' always changes nouns to Nominativ.",
    ],
    assessmentAnswerIdx: 0,
    assessmentExplanation:
      "Masculine nouns change from 'der / ein' in Nominativ to 'den / einen' in Akkusativ after verbs like 'haben / möchten / nehmen'.",
  },
  {
    id: "mission-train-ticket",
    title: "Buy an ICE train ticket",
    titleDe: "ICE-Fahrkarte kaufen",
    location: "Berlin Hauptbahnhof",
    cefr: "A2",
    xpReward: 120,
    vocab: [
      { article: "die", word: "Fahrkarte", meaning: "ticket", plural: "die Fahrkarten" },
      { article: "das", word: "Gleis", meaning: "platform", plural: "die Gleise" },
      { article: "die", word: "Verspätung", meaning: "delay", plural: "die Verspätungen" },
      { article: "der", word: "Anschluss", meaning: "connection", plural: "die Anschlüsse" },
      { article: "die", word: "Rückfahrt", meaning: "return journey", plural: "die Rückfahrten" },
    ],
    waiterLineDe: "Achtung am Gleis 7: Der ICE nach München hat heute zehn Minuten Verspätung.",
    waiterLineEn: "Attention on platform 7: The ICE to Munich has a 10-minute delay today.",
    listeningQuestion: "Which platform is the train to Munich on, and what changed?",
    listeningOptions: [
      "Platform 7 — it is delayed by 10 minutes.",
      "Platform 10 — it was cancelled.",
      "Platform 7 — it leaves 10 minutes early.",
    ],
    listeningAnswerIdx: 0,
    orderPrompt: "Ask politely for a return ticket to Munich at the ticket counter:",
    orderOptions: [
      {
        de: "Ich möchte bitte eine Fahrkarte nach München, hin und zurück.",
        feedback: "Ausgezeichnet! 'Hin und zurück' is the standard German phrase for round-trip.",
        correct: true,
      },
      {
        de: "Gib mir ein Fahrkarte München.",
        feedback: "Avoid imperative 'Gib mir', and 'Fahrkarte' is feminine ('eine Fahrkarte').",
        correct: false,
      },
    ],
    dialogueLineDe: "Möchten Sie einen Sitzplatz am Fenster oder am Gang reservieren?",
    dialogueOptions: [
      {
        de: "Am Fenster, bitte — ich schaue gern nach draußen.",
        en: "By the window, please — I like looking outside.",
        correct: true,
        feedback: "Great natural German response using 'am Fenster' (an + dem Fenster, Dativ)!",
      },
      {
        de: "Die Rechnung, bitte.",
        en: "The bill, please.",
        correct: false,
        feedback: "You're reserving a train seat ('Fenster' = window, 'Gang' = aisle).",
      },
    ],
    assessmentQuestion: "What does 'Gleis 7' mean in a German station announcement?",
    assessmentOptions: [
      "Track / Platform 7",
      "Coach / Car 7",
      "Exit Gate 7",
    ],
    assessmentAnswerIdx: 0,
    assessmentExplanation: "In German stations, 'das Gleis' always refers to the train platform/track.",
  },
];

export function DailyMissionModal({
  missionId = "mission-order-coffee",
  completedIds,
  onCompleteMission,
  onClose,
}: {
  missionId?: string;
  completedIds: readonly string[];
  onCompleteMission: (mission: DailyMissionSpec) => void;
  onClose: () => void;
}) {
  const [activeId, setActiveId] = useState(missionId);
  const mission = DAILY_MISSIONS.find((m) => m.id === activeId) ?? DAILY_MISSIONS[0]!;
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [heardWords, setHeardWords] = useState<string[]>([]);
  const [listenPick, setListenPick] = useState<number | null>(null);
  const [orderPick, setOrderPick] = useState<number | null>(null);
  const [dialoguePick, setDialoguePick] = useState<number | null>(null);
  const [assessPick, setAssessPick] = useState<number | null>(null);

  const resetSteps = (nextId: string) => {
    setActiveId(nextId);
    setStep(1);
    setHeardWords([]);
    setListenPick(null);
    setOrderPick(null);
    setDialoguePick(null);
    setAssessPick(null);
  };

  const alreadyDone = completedIds.includes(mission.id);
  const step1Done = heardWords.length >= 3;
  const step2Done = listenPick === mission.listeningAnswerIdx;
  const step3Done = orderPick !== null && Boolean(mission.orderOptions[orderPick]?.correct);
  const step4Done = dialoguePick !== null && Boolean(mission.dialogueOptions[dialoguePick]?.correct);
  const step5Done = assessPick === mission.assessmentAnswerIdx;

  const finishMission = () => {
    AudioManager.playCue("correct");
    onCompleteMission(mission);
    setStep(6);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mission: ${mission.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040812]/80 p-3 backdrop-blur-md sm:p-6"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#35A8FF]/35 bg-[#080F20]/96 text-[#F5F7FF] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-[#151C2B]/80 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EAC36F]/20 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-[#EAC36F] uppercase">
                <CoffeeIcon className="size-3" aria-hidden />
                Mission · {mission.cefr}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA7BD]">
                <MapPinIcon className="size-3 text-[#55E5FF]" aria-hidden />
                {mission.location}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#EAC36F]">
                <StarIcon className="size-3" aria-hidden />+{mission.xpReward} XP
              </span>
            </div>
            <h2 className="mt-1 font-heading text-xl font-semibold text-[#F5F7FF]">
              {mission.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mission"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border border-white/15 bg-white/5 text-[#9AA7BD] hover:text-white"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* Mission Selector + 5-Step Progress Rail */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {DAILY_MISSIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => resetSteps(m.id)}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors",
                  m.id === mission.id
                    ? "border-[#EAC36F] bg-[#EAC36F] text-[#080F20]"
                    : "border-white/15 bg-white/5 text-[#DCE7F8] hover:border-[#35A8FF]/50",
                )}
              >
                {m.cefr} · {m.titleDe}
                {completedIds.includes(m.id) ? " ✓" : ""}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 text-[10px] font-bold text-[#55E5FF]">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className={cn(
                  "grid size-5 place-items-center rounded-full border",
                  step > n
                    ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                    : step === n
                      ? "border-[#EAC36F] bg-[#EAC36F]/25 text-[#EAC36F]"
                      : "border-white/15 bg-white/5 text-[#9AA7BD]",
                )}
              >
                {n}
              </span>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#55E5FF] uppercase">
                Objective 1 of 5 · Learn 5 Essential Words (Listen to at least 3 to continue)
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {mission.vocab.map((v) => {
                  const listened = heardWords.includes(v.word);
                  return (
                    <button
                      key={v.word}
                      type="button"
                      onClick={() => {
                        AudioManager.speakGerman(`${v.article} ${v.word}`);
                        if (!listened) setHeardWords((prev) => [...prev, v.word]);
                      }}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-colors",
                        listened
                          ? "border-emerald-400/50 bg-emerald-500/12"
                          : "border-white/12 bg-[#151C2B]/80 hover:border-[#35A8FF]/60",
                      )}
                    >
                      <div>
                        <p lang="de" className="text-sm font-semibold text-[#F5F7FF]">
                          <span className="text-[#55E5FF]">{v.article}</span> {v.word}
                        </p>
                        <p className="text-[11px] text-[#9AA7BD]">
                          {v.meaning} · Pl: {v.plural}
                        </p>
                      </div>
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10 text-[#EAC36F]">
                        {listened ? (
                          <CheckCircle2Icon className="size-4 text-emerald-400" />
                        ) : (
                          <Volume2Icon className="size-3.5" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#9AA7BD]">
                  Listened: {heardWords.length}/{mission.vocab.length} words
                </span>
                <button
                  type="button"
                  disabled={!step1Done}
                  onClick={() => setStep(2)}
                  className="cursor-pointer rounded-full bg-[#EAC36F] px-5 py-2 text-xs font-bold text-[#080F20] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next: Listen to Waiter →
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#55E5FF] uppercase">
                Objective 2 of 5 · Understand the German Speaker
              </p>
              <div className="rounded-2xl border border-[#35A8FF]/30 bg-[#151C2B] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#EAC36F]">Audio Dialogue</span>
                  <button
                    type="button"
                    onClick={() => AudioManager.speakGerman(mission.waiterLineDe)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#35A8FF]/20 px-3 py-1 text-xs font-semibold text-[#55E5FF] hover:bg-[#35A8FF]/35"
                  >
                    <Volume2Icon className="size-3.5" />
                    Play German Audio
                  </button>
                </div>
                <p lang="de" className="mt-2 font-heading text-base font-semibold text-[#F5F7FF]">
                  „{mission.waiterLineDe}“
                </p>
              </div>
              <p className="text-sm font-medium text-[#DCE7F8]">{mission.listeningQuestion}</p>
              <div className="space-y-2">
                {mission.listeningOptions.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setListenPick(idx);
                      AudioManager.playCue(idx === mission.listeningAnswerIdx ? "correct" : "error");
                    }}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors",
                      listenPick === idx
                        ? idx === mission.listeningAnswerIdx
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                          : "border-rose-400 bg-rose-500/20 text-rose-100"
                        : "border-white/12 bg-white/5 text-[#DCE7F8] hover:border-[#35A8FF]/60",
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!step2Done}
                  onClick={() => setStep(3)}
                  className="cursor-pointer rounded-full bg-[#EAC36F] px-5 py-2 text-xs font-bold text-[#080F20] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next: Order in German →
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#55E5FF] uppercase">
                Objective 3 of 5 · Speak & Order Politely in German
              </p>
              <p className="text-sm font-medium text-[#DCE7F8]">{mission.orderPrompt}</p>
              <div className="space-y-2">
                {mission.orderOptions.map((opt, idx) => (
                  <button
                    key={opt.de}
                    type="button"
                    onClick={() => {
                      setOrderPick(idx);
                      AudioManager.playCue(opt.correct ? "correct" : "error");
                      if (opt.correct) AudioManager.speakGerman(opt.de);
                    }}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border p-3 text-left transition-colors",
                      orderPick === idx
                        ? opt.correct
                          ? "border-emerald-400 bg-emerald-500/20"
                          : "border-rose-400 bg-rose-500/20"
                        : "border-white/12 bg-white/5 hover:border-[#35A8FF]/60",
                    )}
                  >
                    <p lang="de" className="text-sm font-semibold text-[#F5F7FF]">
                      {opt.de}
                    </p>
                    {orderPick === idx && (
                      <p className="mt-1 text-xs text-[#DCE7F8]">{opt.feedback}</p>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!step3Done}
                  onClick={() => setStep(4)}
                  className="cursor-pointer rounded-full bg-[#EAC36F] px-5 py-2 text-xs font-bold text-[#080F20] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next: Interactive Conversation →
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#55E5FF] uppercase">
                Objective 4 of 5 · Complete the Conversation
              </p>
              <div className="rounded-2xl border border-[#947CFF]/35 bg-[#151C2B] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#947CFF]">Berlin Staff</span>
                  <button
                    type="button"
                    onClick={() => AudioManager.speakGerman(mission.dialogueLineDe)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-[#55E5FF]"
                  >
                    <Volume2Icon className="size-3" /> Hear
                  </button>
                </div>
                <p lang="de" className="mt-1.5 text-base font-semibold text-[#F5F7FF]">
                  „{mission.dialogueLineDe}“
                </p>
              </div>
              <div className="space-y-2">
                {mission.dialogueOptions.map((opt, idx) => (
                  <button
                    key={opt.de}
                    type="button"
                    onClick={() => {
                      setDialoguePick(idx);
                      AudioManager.playCue(opt.correct ? "correct" : "error");
                      if (opt.correct) AudioManager.speakGerman(opt.de);
                    }}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border p-3 text-left transition-colors",
                      dialoguePick === idx
                        ? opt.correct
                          ? "border-emerald-400 bg-emerald-500/20"
                          : "border-rose-400 bg-rose-500/20"
                        : "border-white/12 bg-white/5 hover:border-[#35A8FF]/60",
                    )}
                  >
                    <p lang="de" className="text-sm font-semibold text-[#F5F7FF]">
                      {opt.de}
                    </p>
                    <p className="text-[11px] text-[#9AA7BD]">{opt.en}</p>
                    {dialoguePick === idx && (
                      <p className="mt-1 text-xs text-[#DCE7F8]">{opt.feedback}</p>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!step4Done}
                  onClick={() => setStep(5)}
                  className="cursor-pointer rounded-full bg-[#EAC36F] px-5 py-2 text-xs font-bold text-[#080F20] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next: Final Assessment →
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wider text-[#EAC36F] uppercase">
                Objective 5 of 5 · Short Comprehension Assessment
              </p>
              <p className="text-sm font-semibold text-[#F5F7FF]">{mission.assessmentQuestion}</p>
              <div className="space-y-2">
                {mission.assessmentOptions.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setAssessPick(idx);
                      AudioManager.playCue(idx === mission.assessmentAnswerIdx ? "correct" : "error");
                    }}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors",
                      assessPick === idx
                        ? idx === mission.assessmentAnswerIdx
                          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                          : "border-rose-400 bg-rose-500/20 text-rose-100"
                        : "border-white/12 bg-white/5 text-[#DCE7F8] hover:border-[#35A8FF]/60",
                    )}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {step5Done && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/12 p-3 text-xs text-emerald-100">
                  ✓ {mission.assessmentExplanation}
                </div>
              )}
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={!step5Done}
                  onClick={finishMission}
                  className="cursor-pointer rounded-full bg-gradient-to-r from-[#EAC36F] to-[#F59E0B] px-6 py-2 text-xs font-bold text-[#080F20] shadow-lg disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Claim Verified +{mission.xpReward} XP →
                </button>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="flex flex-col items-center py-6 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/40">
                <SparklesIcon className="size-7" />
              </span>
              <h3 className="mt-4 font-heading text-2xl font-semibold text-[#F5F7FF]">
                Mission Accomplished!
              </h3>
              <p className="mt-1 max-w-md text-xs text-[#9AA7BD]">
                You completed all 5 real German objectives for{" "}
                <strong className="text-[#EAC36F]">{mission.title}</strong>.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-bold">
                <span className="rounded-full bg-[#EAC36F]/20 px-3 py-1 text-[#EAC36F]">
                  {alreadyDone ? "Verified Practice Complete" : `+${mission.xpReward} Verified XP`}
                </span>
                <span className="rounded-full bg-[#35A8FF]/20 px-3 py-1 text-[#55E5FF]">
                  Vocabulary Mastery +1
                </span>
                <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-300">
                  Progress Saved
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 cursor-pointer rounded-full bg-[#F5F7FF] px-6 py-2 text-xs font-bold text-[#080F20]"
              >
                Return to 3D Universe
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
