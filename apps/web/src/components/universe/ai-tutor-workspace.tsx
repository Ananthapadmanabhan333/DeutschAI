"use client";

import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  Edit3Icon,
  MicIcon,
  MicOffIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PaperclipIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SendIcon,
  SparklesIcon,
  SquareIcon,
  Trash2Icon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { browserApi } from "@/lib/api/client";
import type { CefrLevel } from "@/lib/api/queries";
import {
  ALL_GRAMMAR_KB,
  analyzeGermanInput,
  type EvidenceMasteryState,
} from "@/lib/learning-studios";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { AudioManager } from "@/lib/universe";
import { cn } from "@/lib/utils";

export type TutorWorkspaceMode =
  | "general"
  | "grammar"
  | "vocabulary"
  | "speaking"
  | "writing"
  | "translation"
  | "exam"
  | "immersion";

const TUTOR_MODES: readonly {
  id: TutorWorkspaceMode;
  label: string;
  hint: string;
}[] = [
  { id: "general", label: "General Tutor", hint: "Balanced German explanations & practice" },
  { id: "grammar", label: "Grammar Teacher", hint: "Cases, articles, word order & exercises" },
  { id: "vocabulary", label: "Vocabulary Coach", hint: "Articles, plurals, nuances & spaced review" },
  { id: "speaking", label: "Speaking Partner", hint: "Natural dialogue with pronunciation feedback" },
  { id: "writing", label: "Writing Assistant", hint: "Emails, essays & exam rubric corrections" },
  { id: "translation", label: "Translation Assistant", hint: "Accurate DE ↔ EN translations with notes" },
  { id: "exam", label: "Exam Preparation", hint: "Goethe, telc & TestDaF strategy drills" },
  { id: "immersion", label: "Immersion Mode", hint: "100% Deutsch — real native conversation" },
];

interface InlineExercise {
  prompt: string;
  options: readonly string[];
  correctIdx: number;
  explanation: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  germanSpeak?: string;
  correction?: string;
  attachmentName?: string;
  exercise?: InlineExercise;
  exercisePick?: number;
  timestamp: string;
}

interface ChatThread {
  id: string;
  title: string;
  mode: TutorWorkspaceMode;
  updatedAt: string;
  messages: ChatMessage[];
}

const THREADS_STORAGE_KEY = "deutschai.aiTutorThreads.v1";

function loadThreads(): ChatThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(THREADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ChatThread[]) : [];
  } catch {
    return [];
  }
}

function saveThreads(threads: ChatThread[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THREADS_STORAGE_KEY, JSON.stringify(threads.slice(0, 30)));
  } catch {
    // ignore storage quota errors
  }
}

const QUICK_PROMPTS: readonly { label: string; text: string; mode: TutorWorkspaceMode }[] = [
  {
    label: "Why dem instead of den?",
    text: "Why do we use dem instead of den?",
    mode: "grammar",
  },
  {
    label: "Check my café order",
    text: "Ich will ein Kaffee mit Hafermilch, bitte.",
    mode: "speaking",
  },
  {
    label: "Correct my B1 email",
    text: "Sehr geehrte Damen und Herren, ich schreibe weil ich habe eine Frage zum Termin.",
    mode: "writing",
  },
  {
    label: "Immersion chat (Deutsch)",
    text: "Hallo! Ich wohne seit zwei Monaten in Berlin und lerne Deutsch.",
    mode: "immersion",
  },
];

function buildStructuredGermanReply(
  prompt: string,
  mode: TutorWorkspaceMode,
  level: CefrLevel,
  evidence: EvidenceMasteryState,
): {
  content: string;
  germanSpeak: string;
  correction?: string;
  exercise?: InlineExercise;
} {
  const lower = prompt.toLowerCase();

  // Deep case comparison: dem vs den (Dativ vs Akkusativ)
  if ((lower.includes("dem") && lower.includes("den")) || lower.includes("dativ")) {
    return {
      content: [
        "### Dativ (`dem`) vs. Akkusativ (`den`) — Masculine & Neuter Articles",
        "",
        "In German, **`den`** marks a **masculine direct object (Akkusativ)** — answering *Whom / What?*, while **`dem`** marks a **masculine or neuter indirect object (Dativ)** — answering *To / For whom? or Where?*.",
        "",
        "**Comparison Table:**",
        "- **Nominativ (Subject):** `der Mann` / `das Kind`",
        "- **Akkusativ (Direct Object):** `den Mann` *(changes!)* / `das Kind`",
        "- **Dativ (Indirect Object):** `dem Mann` / `dem Kind`",
        "",
        "**German Examples:**",
        "- **Akkusativ:** *Ich sehe **den** Lehrer.* → I see the teacher. (Direct object)",
        "- **Dativ:** *Ich helfe **dem** Lehrer.* → I help the teacher. (`helfen` always takes Dativ!)",
        "- **Two-way preposition (location vs. direction):** *Das Buch liegt auf **dem** Tisch* (Dativ: static) vs. *Ich lege das Buch auf **den** Tisch* (Akkusativ: movement).",
        "",
        `Tailored to your **${level}** track — try the quick check below to lock this in:`,
      ].join("\n"),
      germanSpeak: "Ich sehe den Lehrer. Ich helfe dem Lehrer.",
      exercise: {
        prompt: "Choose the right article: „Wir danken ___ Freund für seine Hilfe.“ (danken = Dativ)",
        options: ["den", "dem", "der"],
        correctIdx: 1,
        explanation:
          "Correct! 'danken' always takes the Dativ case, so masculine 'der Freund' becomes 'dem Freund'.",
      },
    };
  }

  // Live backend-style linguistic analysis + Grammar KB lookup
  const mappedMode =
    mode === "immersion"
      ? "immersion"
      : mode === "grammar"
        ? "grammar"
        : mode === "vocabulary"
          ? "vocabulary"
          : mode === "exam"
            ? "exam"
            : "learning";

  const analysis = analyzeGermanInput(prompt, mappedMode);
  const weakAreas = Object.entries(evidence.errorCategories)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k]) => k);

  const matchedTopic = ALL_GRAMMAR_KB.find(
    (g) =>
      lower.includes(g.englishTranslation.toLowerCase().split(" ")[0] ?? "") ||
      lower.includes(g.titleDe.toLowerCase().split(" ")[0] ?? ""),
  );

  if (mode === "immersion") {
    return {
      content: [
        `„${analysis.replyDe}“`,
        "",
        analysis.detectedMistake
          ? `**Kleiner Hinweis:** ${analysis.feedbackEn}`
          : "**Sehr schön!** Dein Satz klingt natürlich auf Deutsch.",
        "",
        `Erzähl mir gern noch einen Satz dazu (Niveau **${level}**).`,
      ].join("\n"),
      germanSpeak: analysis.replyDe,
      correction: analysis.detectedMistake ? analysis.feedbackEn : undefined,
    };
  }

  const lines: string[] = [
    `### ${TUTOR_MODES.find((m) => m.id === mode)?.label ?? "AI Tutor"} · ${level}`,
    "",
    `**Antwort auf Deutsch:** „${analysis.replyDe}“`,
    "",
    analysis.feedbackEn,
  ];

  if (analysis.detectedMistake) {
    lines.push("", `**Focus Area:** ${analysis.detectedMistake}`);
  }

  if (matchedTopic) {
    lines.push(
      "",
      `**Grammar Rule (${matchedTopic.titleDe}):** ${matchedTopic.explanation}`,
      `- Example: *${matchedTopic.examplesDe[0] ?? ""}* — ${matchedTopic.examplesEn[0] ?? ""}`,
    );
  }

  if (weakAreas.length > 0) {
    lines.push("", `*Personal note (${level}):* We're reinforcing your focus on **${weakAreas.join(", ")}**.`);
  }

  const ex = matchedTopic?.exercises[0];
  return {
    content: lines.join("\n"),
    germanSpeak: analysis.replyDe,
    correction: analysis.detectedMistake,
    exercise: ex
      ? {
          prompt: `${ex.promptEn}: ${ex.sentenceDe}`,
          options: ex.options,
          correctIdx: Math.max(0, ex.options.indexOf(ex.answer)),
          explanation: ex.explanation,
        }
      : undefined,
  };
}

let threadSeq = 1;
function nextUid(prefix: string): string {
  threadSeq += 1;
  return `${prefix}-${threadSeq}`;
}

function createInitialThread(mode: TutorWorkspaceMode, contextPrompt?: string): ChatThread {
  const id = nextUid("thread");
  return {
    id,
    title: contextPrompt ? contextPrompt.slice(0, 34) : "New German Tutor Chat",
    mode,
    updatedAt: "Just now",
    messages: [],
  };
}

/**
 * ChatGPT / Gemini-Grade Dedicated German AI Tutor Workspace:
 * - Expandable left conversation history sidebar (New Chat, Search, Persist, Delete)
 * - 8 specialized German teaching modes
 * - Streaming replies with Stop Generation, Copy, Regenerate, Edit & Resend, Audio Playback,
 *   Voice Input (Web Speech API), File/Note Attachment, and Interactive Inline Grammar Exercises
 * - Attempts the real FastAPI `/v1/tutor/ask` backend first when signed in, falling back cleanly
 *   to our structured German linguistic engine so every prompt gets instant, high-clarity feedback.
 */
export function AiTutorWorkspace({
  level,
  evidence,
  initialContext,
  onRecordResult,
}: {
  level: CefrLevel;
  evidence: EvidenceMasteryState;
  initialContext?: string;
  onRecordResult: (
    kind: "grammar" | "vocab" | "skill",
    id: string,
    correct: boolean,
    mistakeCat?: string,
  ) => void;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [threads, setThreads] = useState<ChatThread[]>(() => {
    const saved = loadThreads();
    if (saved.length > 0) return saved;
    return [createInitialThread("general", initialContext)];
  });
  const [activeThreadId, setActiveThreadId] = useState<string>(
    () => threads[0]?.id ?? createInitialThread("general").id,
  );
  const [input, setInput] = useState(initialContext ? `Explain: ${initialContext}` : "");
  const [attachment, setAttachment] = useState<{ name: string; snippet: string } | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [listening, setListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const streamTimerRef = useRef<number | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeThread =
    threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? createInitialThread("general");

  useEffect(() => {
    saveThreads(threads);
  }, [threads]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread.messages.length, streaming]);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    };
  }, []);

  const stopStreaming = () => {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setStreaming(false);
  };

  const updateActiveThread = (updater: (t: ChatThread) => ChatThread) => {
    setThreads((prev) => prev.map((t) => (t.id === activeThread.id ? updater(t) : t)));
  };

  const setMode = (mode: TutorWorkspaceMode) => {
    updateActiveThread((t) => ({ ...t, mode }));
  };

  const startNewChat = () => {
    stopStreaming();
    const fresh = createInitialThread(activeThread.mode);
    setThreads((prev) => [fresh, ...prev]);
    setActiveThreadId(fresh.id);
    setInput("");
    setAttachment(null);
  };

  const deleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = createInitialThread("general");
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (id === activeThread.id) setActiveThreadId(next[0]!.id);
      return next;
    });
  };

  const runAssistantResponse = async (
    userText: string,
    mode: TutorWorkspaceMode,
    replaceLastAssistant = false,
  ) => {
    stopStreaming();
    setStreaming(true);

    const localStructured = buildStructuredGermanReply(userText, mode, level, evidence);
    let finalText = localStructured.content;

    // Call the real authenticated backend `/v1/ai/conversations` only when a live Supabase session exists
    try {
      const supabase = createSupabaseBrowserClient();
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      if (session?.access_token) {
        const api = browserApi();
        const apiTool =
          mode === "grammar"
            ? "grammar_explain"
            : mode === "vocabulary"
              ? "vocab_help"
              : mode === "translation"
                ? "translate"
                : "check_sentence";
        const { data } = await api.POST("/v1/ai/conversations", {
          body: { mode: "tool", tool_name: apiTool, first_message: userText } as never,
        });
        const rec = data as { assistant_message?: { content?: string }; reply?: string } | undefined;
        const backendAnswer = rec?.assistant_message?.content ?? rec?.reply;
        if (backendAnswer && backendAnswer.trim().length > 12) {
          finalText = backendAnswer.trim();
        }
      }
    } catch {
      // Fall back cleanly to our structured German linguistic engine
    }

    const msgId = nextUid("msg");
    const baseAssistant: ChatMessage = {
      id: msgId,
      role: "assistant",
      content: "",
      germanSpeak: localStructured.germanSpeak,
      correction: localStructured.correction,
      exercise: localStructured.exercise,
      timestamp: "Now",
    };

    updateActiveThread((t) => {
      const msgs = replaceLastAssistant
        ? t.messages.slice(0, Math.max(0, t.messages.length - 1))
        : t.messages;
      return {
        ...t,
        updatedAt: "Just now",
        messages: [...msgs, baseAssistant],
      };
    });

    // Smooth word-by-word streaming animation with instant Stop support
    const tokens = finalText.split(" ");
    let cursor = 0;
    streamTimerRef.current = window.setInterval(() => {
      cursor += 4;
      const chunk = tokens.slice(0, cursor).join(" ");
      updateActiveThread((t) => ({
        ...t,
        messages: t.messages.map((m) => (m.id === msgId ? { ...m, content: chunk } : m)),
      }));
      if (cursor >= tokens.length) {
        stopStreaming();
      }
    }, 28);
  };

  const handleSend = (overrideText?: string, overrideMode?: TutorWorkspaceMode) => {
    const raw = (overrideText ?? input).trim();
    if (!raw || streaming) return;

    const fullPrompt = attachment ? `${raw}\n\n[Attached: ${attachment.name}]\n${attachment.snippet}` : raw;
    const modeToUse = overrideMode ?? activeThread.mode;
    const userMsg: ChatMessage = {
      id: nextUid("u"),
      role: "user",
      content: raw,
      attachmentName: attachment?.name,
      timestamp: "Now",
    };

    updateActiveThread((t) => ({
      ...t,
      mode: modeToUse,
      title: t.messages.length === 0 ? raw.slice(0, 36) : t.title,
      updatedAt: "Just now",
      messages: [...t.messages, userMsg],
    }));

    setInput("");
    setAttachment(null);
    void runAssistantResponse(fullPrompt, modeToUse);
  };

  const handleEditResend = (msgId: string) => {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    const idx = activeThread.messages.findIndex((m) => m.id === msgId);
    if (idx === -1) return;
    const updatedUser: ChatMessage = {
      ...activeThread.messages[idx]!,
      content: trimmed,
    };
    updateActiveThread((t) => ({
      ...t,
      messages: [...t.messages.slice(0, idx), updatedUser],
    }));
    setEditingMsgId(null);
    setEditDraft("");
    void runAssistantResponse(trimmed, activeThread.mode);
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    type RecognitionCtor = new () => {
      lang: string;
      interimResults: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const w = window as unknown as {
      SpeechRecognition?: RecognitionCtor;
      webkitSpeechRecognition?: RecognitionCtor;
    };
    const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = activeThread.mode === "immersion" ? "de-DE" : "de-DE";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith("text/") || file.name.endsWith(".md")) {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachment({
          name: file.name,
          snippet: String(reader.result ?? "").slice(0, 600),
        });
      };
      reader.readAsText(file);
    } else {
      setAttachment({ name: file.name, snippet: `(Uploaded image/file: ${file.name})` });
    }
    e.target.value = "";
  };

  const filteredThreads = threads.filter((t) =>
    t.title.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const activeModeSpec = TUTOR_MODES.find((m) => m.id === activeThread.mode) ?? TUTOR_MODES[0]!;

  return (
    <div className="relative flex size-full overflow-hidden bg-[#0A1C16] pt-14 pb-[62px] text-[#F5F7F2] md:pb-16">
      {/* Animated Living Emerald & Champagne-Gold Ambient Background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-emerald-aurora absolute -top-24 left-1/4 size-[520px] rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.22),transparent_70%)] blur-3xl" />
        <div className="animate-emerald-float absolute right-[-60px] bottom-[-40px] size-[480px] rounded-full bg-[radial-gradient(circle,rgba(234,195,111,0.18),transparent_70%)] blur-3xl" />
        <div className="animate-emerald-aurora absolute bottom-1/4 left-[-80px] size-[420px] rounded-full bg-[radial-gradient(circle,rgba(94,234,212,0.14),transparent_70%)] blur-3xl" />
      </div>

      {/* MOBILE SLIDE-OVER CONVERSATION HISTORY DRAWER */}
      {mobileHistoryOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <aside
            aria-label="Mobile conversation history"
            className="relative z-10 flex h-full w-[82vw] max-w-xs flex-col border-r border-[#34D399]/25 bg-[#0A1C16] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  startNewChat();
                  setMobileHistoryOpen(false);
                }}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-3 text-xs font-bold text-[#071712]"
              >
                <PlusIcon className="size-4" aria-hidden />
                New Chat
              </button>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="Close chat history"
                className="grid size-11 cursor-pointer place-items-center rounded-xl border border-[#34D399]/25 bg-white/5 text-[#D8F3E8]"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="relative mt-3">
              <SearchIcon
                className="pointer-events-none absolute top-3.5 left-3 size-4 text-[#A5C4B8]"
                aria-hidden
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats…"
                className="min-h-11 w-full rounded-xl border border-[#34D399]/25 bg-[#0D231B] py-2 pr-3 pl-9 text-sm text-[#F5F7F2] placeholder:text-[#A5C4B8] focus:border-[#34D399] focus:outline-none"
              />
            </div>

            <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto">
              {filteredThreads.map((t) => {
                const isAct = t.id === activeThread.id;
                return (
                  <div
                    key={t.id}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5",
                      isAct
                        ? "border-[#34D399]/55 bg-[#132E25] text-[#F5F7F2]"
                        : "border-transparent text-[#A5C4B8] hover:bg-white/5",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveThreadId(t.id);
                        setMobileHistoryOpen(false);
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <p className="truncate text-xs font-semibold">{t.title}</p>
                      <p className="text-[11px] text-[#A5C4B8]">
                        {TUTOR_MODES.find((m) => m.id === t.mode)?.label ?? "Tutor"} ·{" "}
                        {t.messages.length} msgs
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteThread(t.id)}
                      aria-label={`Delete ${t.title}`}
                      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-[#A5C4B8] hover:bg-white/10 hover:text-rose-400"
                    >
                      <Trash2Icon className="size-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* EXPANDABLE LEFT CONVERSATION HISTORY SIDEBAR */}
      {sidebarOpen && (
        <aside
          aria-label="Conversation history"
          className="relative z-10 hidden w-68 shrink-0 flex-col border-r border-[#34D399]/20 bg-[#0D231B]/88 p-3 backdrop-blur-xl md:flex"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-3 py-2 text-xs font-bold text-[#071712] shadow-md hover:opacity-95"
            >
              <PlusIcon className="size-3.5" aria-hidden />
              New Chat
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
              className="grid size-8 cursor-pointer place-items-center rounded-xl border border-[#34D399]/20 bg-white/5 text-[#A5C4B8] hover:text-white"
            >
              <PanelLeftCloseIcon className="size-4" />
            </button>
          </div>

          {/* Search Conversations */}
          <div className="relative mt-2.5">
            <SearchIcon
              className="pointer-events-none absolute top-2.5 left-2.5 size-3.5 text-[#A5C4B8]"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations…"
              className="w-full rounded-xl border border-[#34D399]/20 bg-[#0A1C16]/90 py-1.5 pr-3 pl-8 text-xs text-[#F5F7F2] placeholder:text-[#A5C4B8] focus:border-[#34D399] focus:outline-none"
            />
          </div>

          {/* Thread List */}
          <div className="mt-3 flex-1 space-y-1 overflow-y-auto pr-0.5">
            {filteredThreads.map((t) => {
              const isAct = t.id === activeThread.id;
              return (
                <div
                  key={t.id}
                  className={cn(
                    "group flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 transition-colors",
                    isAct
                      ? "border-[#34D399]/50 bg-[#132E25] text-[#F5F7F2]"
                      : "border-transparent text-[#A5C4B8] hover:bg-white/5 hover:text-[#F5F7F2]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setActiveThreadId(t.id)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <p className="truncate text-xs font-medium">{t.title}</p>
                    <p className="text-[10px] text-[#A5C4B8]">
                      {TUTOR_MODES.find((m) => m.id === t.mode)?.label ?? "Tutor"} ·{" "}
                      {t.messages.length} msgs
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteThread(t.id)}
                    aria-label={`Delete ${t.title}`}
                    className="cursor-pointer rounded-lg p-1 text-[#A5C4B8] opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-rose-400"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Learner Context Footer */}
          <div className="mt-2 rounded-xl border border-[#34D399]/20 bg-[#0A1C16]/90 p-2.5 text-[11px]">
            <p className="font-semibold text-[#5EEAD4]">Contextual Intelligence</p>
            <p className="mt-0.5 text-[#A5C4B8]">
              Level <strong className="text-[#F5F7F2]">{level}</strong> ·{" "}
              {evidence.completedGrammarIds.length} grammar drills ·{" "}
              {evidence.masteredVocabIds.length} words mastered
            </p>
          </div>
        </aside>
      )}

      {/* MAIN CHATGPT / GEMINI CONVERSATION WORKSPACE */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Workspace Header + Mobile History/New Chat + 8 Mode Selector */}
        <div className="flex flex-col gap-2 border-b border-[#34D399]/20 bg-[#0D231B]/86 px-3 py-2.5 backdrop-blur-xl sm:px-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {/* Mobile History Drawer Toggle */}
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(true)}
                aria-label="Open conversation history"
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#34D399]/25 bg-white/5 text-[#D8F3E8] md:hidden"
              >
                <PanelLeftOpenIcon className="size-4" />
              </button>

              {!sidebarOpen && (
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open conversation history"
                  className="hidden size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-[#34D399]/25 bg-white/5 text-[#A5C4B8] hover:text-white md:grid"
                >
                  <PanelLeftOpenIcon className="size-4" />
                </button>
              )}
              <span className="hidden size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#10B981] to-[#34D399] text-[#071712] sm:grid">
                <BotIcon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#F5F7F2]">
                  AI Tutor · <span className="text-[#5EEAD4]">{activeModeSpec.label}</span>
                </p>
                <p className="truncate text-[11px] text-[#A5C4B8]">{activeModeSpec.hint}</p>
              </div>
            </div>

            {/* Mobile Quick New Chat CTA */}
            <button
              type="button"
              onClick={startNewChat}
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] px-3 text-xs font-bold text-[#071712] md:hidden"
            >
              <PlusIcon className="size-3.5" aria-hidden />
              New
            </button>
          </div>

          {/* 8 Tutor Mode Pills (All >= 40px tall with smooth right fade indicator) */}
          <div className="relative">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-8">
              {TUTOR_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={cn(
                    "min-h-10 shrink-0 cursor-pointer rounded-full border px-3.5 text-xs font-semibold whitespace-nowrap transition-colors",
                    activeThread.mode === m.id
                      ? "border-[#34D399] bg-[#10B981]/25 text-[#F5F7F2]"
                      : "border-white/12 bg-white/5 text-[#A5C4B8] hover:text-[#F5F7F2]",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#0D231B] to-transparent"
            />
          </div>
        </div>

        {/* Main Scrollable Message Stream */}
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
            {activeThread.messages.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <span className="grid size-14 place-items-center rounded-2xl border border-[#34D399]/40 bg-gradient-to-br from-[#10B981]/25 to-[#EAC36F]/20 text-[#5EEAD4]">
                  <SparklesIcon className="size-7" aria-hidden />
                </span>
                <h2 className="mt-4 font-heading text-2xl font-semibold text-[#F5F7F2]">
                  Ask anything about German
                </h2>
                <p className="mt-1.5 max-w-lg text-xs text-[#A5C4B8]">
                  Get instant grammar breakdowns, sentence corrections, Dativ/Akkusativ comparisons,
                  interactive exercises, spoken audio, and {level}-level conversation practice.
                </p>

                <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => handleSend(qp.text, qp.mode)}
                      className="cursor-pointer rounded-2xl border border-[#34D399]/25 bg-[#132E25]/88 p-3.5 text-left backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-[#EAC36F]/60"
                    >
                      <p className="text-xs font-semibold text-[#5EEAD4]">{qp.label}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-[#A5C4B8]">{qp.text}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeThread.messages.map((msg, mIdx) => {
                const isLastAssistant =
                  msg.role === "assistant" && mIdx === activeThread.messages.length - 1;
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex gap-3",
                      msg.role === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    {msg.role === "assistant" && (
                      <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-xl border border-[#34D399]/40 bg-[#132E25] text-[#5EEAD4]">
                        <BotIcon className="size-4" aria-hidden />
                      </span>
                    )}

                    <div
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed backdrop-blur-md",
                        msg.role === "user"
                          ? "border border-[#EAC36F]/25 bg-[#173C30]/92 text-[#F5F7F2]"
                          : "border border-[#34D399]/25 bg-[#0F261E]/90 text-[#F5F7F2]",
                      )}
                    >
                      {msg.attachmentName && (
                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#5EEAD4]">
                          <PaperclipIcon className="size-3" /> {msg.attachmentName}
                        </span>
                      )}

                      {editingMsgId === msg.id ? (
                        <div className="space-y-2">
                          <textarea
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            rows={2}
                            className="w-full rounded-xl border border-[#34D399] bg-[#0A1C16] p-2 text-xs text-[#F5F7F2] focus:outline-none"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="cursor-pointer rounded-full border border-white/15 px-3 py-1 text-[11px]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditResend(msg.id)}
                              className="cursor-pointer rounded-full bg-[#10B981] px-3 py-1 text-[11px] font-bold text-[#071712]"
                            >
                              Save & Resend
                            </button>
                          </div>
                        </div>
                      ) : (
                        <FormattedMessage text={msg.content} />
                      )}

                      {/* Interactive Inline Grammar / Practice Exercise inside AI Reply */}
                      {msg.exercise && (
                        <div className="mt-3 rounded-xl border border-[#34D399]/30 bg-[#0A1C16]/90 p-3">
                          <p className="text-[10px] font-bold tracking-wider text-[#EAC36F] uppercase">
                            Interactive Check
                          </p>
                          <p className="mt-1 text-xs font-medium text-[#F5F7F2]">
                            {msg.exercise.prompt}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {msg.exercise.options.map((opt, oIdx) => {
                              const picked = msg.exercisePick === oIdx;
                              const isCorrect = oIdx === msg.exercise!.correctIdx;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    updateActiveThread((t) => ({
                                      ...t,
                                      messages: t.messages.map((m) =>
                                        m.id === msg.id ? { ...m, exercisePick: oIdx } : m,
                                      ),
                                    }));
                                    AudioManager.playCue(isCorrect ? "correct" : "error");
                                    onRecordResult("grammar", `tutor-ex-${msg.id}`, isCorrect, "case");
                                  }}
                                  className={cn(
                                    "min-h-10 cursor-pointer rounded-xl border px-4 text-xs font-semibold transition-colors",
                                    msg.exercisePick === undefined
                                      ? "border-[#34D399]/30 bg-white/5 hover:border-[#EAC36F]"
                                      : isCorrect
                                        ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                                        : picked
                                          ? "border-rose-400 bg-rose-500/20 text-rose-200"
                                          : "border-white/10 opacity-50",
                                  )}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {msg.exercisePick !== undefined && (
                            <p className="mt-2 text-xs text-[#A5C4B8]">
                              {msg.exercise.explanation}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Message Action Bar (All >= 40px thumb-friendly targets) */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-[#A5C4B8]">
                        {msg.role === "assistant" && msg.germanSpeak && (
                          <button
                            type="button"
                            onClick={() => AudioManager.speakGerman(msg.germanSpeak!)}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 hover:text-[#5EEAD4]"
                          >
                            <Volume2Icon className="size-3.5" /> Listen DE
                          </button>
                        )}
                        {msg.role === "assistant" && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(msg.content);
                              setCopiedId(msg.id);
                              window.setTimeout(() => setCopiedId(null), 1600);
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 hover:text-[#F5F7F2]"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <CheckIcon className="size-3.5 text-emerald-400" /> Copied
                              </>
                            ) : (
                              <>
                                <CopyIcon className="size-3.5" /> Copy
                              </>
                            )}
                          </button>
                        )}
                        {isLastAssistant && !streaming && (
                          <button
                            type="button"
                            onClick={() => {
                              const lastUser = [...activeThread.messages]
                                .reverse()
                                .find((m) => m.role === "user");
                              if (lastUser) {
                                void runAssistantResponse(lastUser.content, activeThread.mode, true);
                              }
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 hover:text-[#EAC36F]"
                          >
                            <RefreshCwIcon className="size-3.5" /> Regenerate
                          </button>
                        )}
                        {msg.role === "user" && editingMsgId !== msg.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditDraft(msg.content);
                            }}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 hover:text-[#F5F7F2]"
                          >
                            <Edit3Icon className="size-3.5" /> Edit
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Message Composer (Clean 44px single-line input + 44px controls — zero placeholder clipping!) */}
        <div className="border-t border-[#34D399]/20 bg-[#0D231B]/92 px-3 py-2.5 backdrop-blur-xl sm:px-4 sm:py-3">
          <div className="mx-auto w-full max-w-3xl">
            {attachment && (
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#34D399]/40 bg-[#132E25] px-3 py-1 text-xs text-[#5EEAD4]">
                <PaperclipIcon className="size-3.5" />
                <span>{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="cursor-pointer text-[#A5C4B8] hover:text-white"
                >
                  <XIcon className="size-3.5" />
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-1.5 rounded-2xl border border-[#34D399]/30 bg-[#0A1C16]/95 p-1.5 focus-within:border-[#EAC36F]"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,image/*"
                onChange={handleFileAttach}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach text or image"
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-[#A5C4B8] hover:bg-white/10 hover:text-[#F5F7F2]"
              >
                <PaperclipIcon className="size-4" />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask your German tutor…"
                aria-label="Ask your German tutor"
                className="h-11 min-w-0 flex-1 bg-transparent px-1 text-sm text-[#F5F7F2] placeholder:text-[#A5C4B8] focus:outline-none"
              />

              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label={listening ? "Listening…" : "Voice input"}
                className={cn(
                  "grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl transition-colors",
                  listening
                    ? "bg-rose-500/25 text-rose-300"
                    : "text-[#A5C4B8] hover:bg-white/10 hover:text-[#5EEAD4]",
                )}
              >
                {listening ? <MicOffIcon className="size-4" /> : <MicIcon className="size-4" />}
              </button>

              {streaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="Stop generating"
                  className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-rose-500/25 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/40"
                >
                  <SquareIcon className="size-3.5" /> Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl bg-gradient-to-r from-[#10B981] to-[#059669] text-[#071712] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <SendIcon className="size-4" />
                </button>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Clean lightweight Markdown-style renderer for structured German tutor messages. */
function FormattedMessage({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        if (line.startsWith("### ")) {
          return (
            <h3 key={i} className="font-heading text-base font-semibold text-[#5EEAD4]">
              {line.slice(4)}
            </h3>
          );
        }
        if (line.startsWith("- ")) {
          return (
            <p key={i} className="pl-3 text-xs leading-relaxed text-[#D8F3E8]">
              • <InlineBold text={line.slice(2)} />
            </p>
          );
        }
        return (
          <p key={i} className="text-xs leading-relaxed text-[#F5F7F2] sm:text-sm">
            <InlineBold text={line} />
          </p>
        );
      })}
    </div>
  );
}

function InlineBold({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-[#EAC36F]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
          return (
            <code
              key={idx}
              className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#5EEAD4]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return (
            <em key={idx} className="italic text-[#D8F3E8]">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}
