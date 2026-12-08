"use client";

import { ApiError, isProblemDetails } from "@deutschai/api-client";
import { Button } from "@deutschai/ui/button";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2Icon, ChevronDownIcon, SendIcon, SquareIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { browserEventStream } from "@/lib/api/client";
import { tutorKeys, type Conversation, type Scenario, type TutorMessage } from "@/lib/api/queries";
import { enterClass } from "@/lib/motion";
import type { CharacterMood, QuickPhrase } from "@/lib/simulators";
import { cn } from "@/lib/utils";

import { ListenButton } from "../speech/listen-button";
import { VoiceInput } from "../speech/voice-input";
import { AiNote, tutorErrorMessage } from "./answer-view";
import { CorrectionView, MarkedSentence } from "./correction-view";
import { TutorAvatar, TypingIndicator } from "./presence";

const MAX_LENGTH = 1000;

type FeedbackState = "checking" | "unavailable";

/** A practice conversation in one scenario: the tutor plays its role, every learner message
 * is checked, and the corrections appear under the message itself. */
export function RolePlay({
  conversation,
  scenario,
  messages,
  onCharacterStateChange,
  onUserMessageSent,
  quickPhrases,
}: {
  conversation: Conversation;
  scenario: Scenario | undefined;
  messages: TutorMessage[];
  /** Optional hook driving a live 3D AI character's animation state during the conversation. */
  onCharacterStateChange?: (mood: CharacterMood) => void;
  /** Optional hook notified with each learner German turn for real-time objective tracking. */
  onUserMessageSent?: (text: string) => void;
  /** Optional clickable CEFR quick-phrase chips displayed above the composer. */
  quickPhrases?: readonly QuickPhrase[];
}) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [tutorMode, setTutorMode] = useState<"learning" | "immersion">("learning");
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<Record<string, FeedbackState>>({});
  const [announcement, setAnnouncement] = useState("");
  // Messages that arrive while the page is open rise into place once. The history loaded
  // with the page stays still, and so does a reply: it was already on screen as it streamed.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);

  const { turns, feedback } = useMemo(() => {
    const feedback = new Map<string, TutorMessage>();
    const turns: TutorMessage[] = [];
    for (const message of messages) {
      if (message.kind === "correction" && message.reply_to_id) {
        feedback.set(message.reply_to_id, message);
      } else {
        turns.push(message);
      }
    }
    return { turns, feedback };
  }, [messages]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [turns.length, streaming, feedback.size]);

  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    if (!onCharacterStateChange) return;
    if (streaming && streaming.length > 0) {
      onCharacterStateChange("speaking");
    } else if (sending) {
      onCharacterStateChange("thinking");
    } else if (draft.trim().length > 0) {
      onCharacterStateChange("listening");
    } else {
      onCharacterStateChange("idle");
    }
  }, [streaming, sending, draft, onCharacterStateChange]);

  function append(message: TutorMessage, rise = false) {
    if (rise) setFresh((ids) => new Set(ids).add(message.id));
    queryClient.setQueryData<TutorMessage[]>(tutorKeys.messages(conversation.id), (old) =>
      old?.some((m) => m.id === message.id) ? old : [...(old ?? []), message],
    );
  }

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    const controller = new AbortController();
    abort.current = controller;
    let sentId: string | null = null;
    try {
      await browserEventStream(
        `/v1/ai/conversations/${conversation.id}/messages`,
        { text },
        ({ event, data }) => {
          switch (event) {
            case "message": {
              const message = data as TutorMessage;
              sentId = message.id;
              append(message, true);
              onUserMessageSent?.(message.content);
              setDraft("");
              setStreaming("");
              setFeedbackState((s) => ({ ...s, [message.id]: "checking" }));
              break;
            }
            case "delta":
              setStreaming((text) => (text ?? "") + (data as { text: string }).text);
              break;
            case "reply": {
              const reply = data as TutorMessage;
              append(reply);
              setStreaming(null);
              setAnnouncement(reply.content);
              break;
            }
            case "feedback":
              append(data as TutorMessage, true);
              onCharacterStateChange?.("encouragement");
              break;
            case "feedback_unavailable":
              if (sentId) setFeedbackState((s) => ({ ...s, [sentId!]: "unavailable" }));
              break;
            case "error":
              setError(tutorErrorMessage(isProblemDetails(data) ? new ApiError(data) : data));
              setStreaming(null);
              break;
          }
        },
        controller.signal,
      );
    } catch (e) {
      if (!controller.signal.aborted) setError(tutorErrorMessage(e));
    } finally {
      setStreaming(null);
      setSending(false);
      if (sentId) {
        const id = sentId;
        setFeedbackState((s) => (s[id] === "checking" ? { ...s, [id]: "unavailable" } : s));
      }
      abort.current = null;
      void queryClient.invalidateQueries({ queryKey: tutorKeys.conversations });
      composer.current?.focus();
    }
  }

  const collectedCorrections = useMemo(
    () =>
      turns
        .filter((t) => t.role === "user")
        .map((t) => ({ turn: t, fb: feedback.get(t.id) }))
        .filter(
          (entry): entry is { turn: TutorMessage; fb: TutorMessage } =>
            Boolean(entry.fb?.correction),
        ),
    [turns, feedback],
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-label="Conversation" className="flex min-h-[60vh] flex-col">
        {/* Learning Mode vs. Immersion Mode Switcher */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card px-3.5 py-2.5 shadow-card">
          <div role="group" aria-label="AI Tutor Mode" className="flex items-center gap-1 rounded-full bg-muted p-1">
            {(
              [
                { id: "learning", label: "Learning Mode" },
                { id: "immersion", label: "Immersion Mode" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={tutorMode === opt.id}
                onClick={() => {
                  setTutorMode(opt.id);
                  if (opt.id === "learning") setDebriefOpen(false);
                }}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
                  tutorMode === opt.id
                    ? "bg-sidebar text-stamp shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {tutorMode === "learning"
              ? "Immediate inline corrections & grammar explanations."
              : "Natural German flow · feedback held for post-chat debrief."}
          </p>
          {tutorMode === "immersion" && collectedCorrections.length > 0 && (
            <button
              type="button"
              onClick={() => setDebriefOpen((o) => !o)}
              className="rounded-full bg-stamp/25 px-3 py-1 text-xs font-semibold text-stamp-foreground transition-colors hover:bg-stamp/40"
            >
              {debriefOpen
                ? "Hide Debrief"
                : `Review Debrief (${collectedCorrections.length})`}
            </button>
          )}
        </div>

        {tutorMode === "immersion" && debriefOpen && collectedCorrections.length > 0 && (
          <div className="mb-6 space-y-3 rounded-2xl border border-stamp/40 bg-card p-4 shadow-card">
            <h3 className="font-heading text-lg font-semibold">Post-Conversation Feedback Debrief</h3>
            <div className="space-y-4">
              {collectedCorrections.map(({ turn, fb }) => (
                <div key={turn.id} className="border-t pt-3 first:border-t-0 first:pt-0">
                  <CorrectionView original={turn.content} correction={fb.correction!} />
                </div>
              ))}
            </div>
          </div>
        )}

        <ol className="flex-1 space-y-5">
          {turns.map((message) =>
            message.role === "user" ? (
              <LearnerTurn
                key={message.id}
                message={message}
                feedback={tutorMode === "learning" ? feedback.get(message.id) : undefined}
                state={tutorMode === "learning" ? feedbackState[message.id] : undefined}
                fresh={fresh}
              />
            ) : (
              <TutorTurn key={message.id} message={message} />
            ),
          )}
          {streaming !== null && (
            <li className={cn("flex max-w-[85%] gap-3", enterClass)} data-streaming>
              <TutorAvatar thinking />
              <div
                className="min-w-0 rounded-2xl rounded-tl-md border bg-card px-4 py-3 shadow-card"
                lang="de"
              >
                {streaming ? (
                  <p className="whitespace-pre-wrap">
                    {streaming}
                    <span
                      className="ml-0.5 inline-block h-4 w-1.5 bg-primary/60 align-middle motion-safe:animate-pulse"
                      aria-hidden
                    />
                  </p>
                ) : (
                  <TypingIndicator />
                )}
              </div>
            </li>
          )}
        </ol>
        <div ref={bottom} />
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>

        <form
          className="sticky bottom-0 mt-6 space-y-2 bg-background/95 pt-4 pb-2 backdrop-blur-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {quickPhrases && quickPhrases.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pb-1" aria-label="Suggested German phrases">
              {quickPhrases.map((phrase) => (
                <button
                  key={phrase.de}
                  type="button"
                  disabled={sending}
                  onClick={() => {
                    setDraft(phrase.de);
                    composer.current?.focus();
                  }}
                  title={`${phrase.en} (${phrase.grammarTag})`}
                  className="cursor-pointer rounded-full border bg-muted/60 px-2.5 py-1 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-muted disabled:opacity-50"
                >
                  <span lang="de">{phrase.de}</span>
                </button>
              ))}
            </div>
          )}
          <label htmlFor="tutor-message" className="sr-only">
            Your message in German
          </label>
          <div className="flex items-end gap-2 rounded-3xl border bg-card p-2 shadow-card focus-within:border-ring">
            <Textarea
              id="tutor-message"
              ref={composer}
              lang="de"
              rows={2}
              maxLength={MAX_LENGTH}
              value={draft}
              disabled={sending}
              placeholder="Antworte auf Deutsch …"
              className="max-h-48 min-h-11 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  void send();
                }
              }}
            />
            <VoiceInput
              disabled={sending}
              onText={(text) => {
                setDraft((d) => (d.trim() ? `${d.trimEnd()} ${text}` : text));
                composer.current?.focus();
              }}
            />
            {sending ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="rounded-full"
                aria-label="Stop the reply"
                onClick={() => abort.current?.abort()}
              >
                <SquareIcon aria-hidden />
              </Button>
            ) : (
              <Button
                type="submit"
                size="icon"
                className="rounded-full"
                aria-label="Send"
                disabled={!draft.trim()}
              >
                <SendIcon aria-hidden />
              </Button>
            )}
          </div>
          <p className="flex justify-between gap-4 text-xs text-muted-foreground">
            <span>
              Enter sends, Shift+Enter starts a new line. The microphone puts what you say into the
              box, for you to check before sending.
            </span>
            {draft.length > MAX_LENGTH - 100 && (
              <span>
                {draft.length}/{MAX_LENGTH}
              </span>
            )}
          </p>
        </form>
      </section>

      <ScenarioPanel
        scenario={scenario}
        onPhrase={(phrase) => {
          setDraft((d) => (d.trim() ? `${d.trimEnd()} ${phrase}` : phrase));
          composer.current?.focus();
        }}
      />
    </div>
  );
}

function TutorTurn({ message }: { message: TutorMessage }) {
  return (
    <li className="flex max-w-[85%] gap-3">
      <TutorAvatar />
      <div className="min-w-0 space-y-1">
        <div className="rounded-2xl rounded-tl-md border bg-card px-4 py-3 shadow-card">
          <p className="whitespace-pre-wrap" lang="de">
            {message.content}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ListenButton text={message.content.slice(0, 400)} />
          {message.ai_generated && (
            <AiNote model={message.model} report={{ feature: "tutor", sourceId: message.id }} />
          )}
        </div>
      </div>
    </li>
  );
}

function LearnerTurn({
  message,
  feedback,
  state,
  fresh,
}: {
  message: TutorMessage;
  feedback?: TutorMessage;
  state?: FeedbackState;
  /** Ids of messages that arrived while the page was open. */
  fresh: ReadonlySet<string>;
}) {
  const [open, setOpen] = useState(false);
  const correction = feedback?.correction;
  const feedbackRises = feedback !== undefined && fresh.has(feedback.id);
  return (
    <li
      className={cn(
        "ml-auto flex max-w-[85%] flex-col items-end gap-1.5",
        fresh.has(message.id) && enterClass,
      )}
    >
      <div className="rounded-2xl rounded-tr-md bg-terracotta/10 px-4 py-3">
        <p className="whitespace-pre-wrap" lang="de">
          {message.content}
        </p>
      </div>
      {correction ? (
        correction.is_correct ? (
          <p
            className={cn(
              "flex items-center gap-1.5 text-sm text-success",
              feedbackRises && enterClass,
            )}
          >
            <CheckCircle2Icon className="size-4" aria-hidden />
            Correct German
          </p>
        ) : (
          <div
            className={cn(
              "w-full rounded-2xl border border-destructive/25 bg-card px-4 py-3 text-left shadow-card",
              feedbackRises && enterClass,
            )}
          >
            <p className="sr-only">Correction:</p>
            <MarkedSentence original={message.content} corrected={correction.corrected} />
            <Button
              variant="ghost"
              size="sm"
              className="mt-1 -ml-2 h-8"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              <ChevronDownIcon
                className={cn("transition-transform", open && "rotate-180")}
                aria-hidden
              />
              {open
                ? "Hide explanation"
                : `Why? ${correction.errors.length} ${correction.errors.length === 1 ? "correction" : "corrections"}`}
            </Button>
            {open && (
              <div className="mt-2 space-y-3">
                <CorrectionView
                  original={message.content}
                  correction={correction}
                  showSentence={false}
                />
                <AiNote
                  model={feedback.model}
                  report={{ feature: "tutor", sourceId: feedback.id }}
                />
              </div>
            )}
          </div>
        )
      ) : state === "checking" ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Spinner className="size-3" /> Checking your German…
        </p>
      ) : state === "unavailable" ? (
        <p className="text-xs text-muted-foreground">No feedback for this message.</p>
      ) : null}
    </li>
  );
}

function ScenarioPanel({
  scenario,
  onPhrase,
}: {
  scenario: Scenario | undefined;
  onPhrase: (phrase: string) => void;
}) {
  if (!scenario) return null;
  return (
    <aside
      className="space-y-6 rounded-2xl border bg-card p-5 shadow-card lg:sticky lg:top-24 lg:self-start"
      aria-label="About this scenario"
    >
      <section className="space-y-2">
        <h2 className="text-base font-semibold">What you practise</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {scenario.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
        <dl className="space-y-2 text-sm">
          <div>
            <dt className="font-medium">Your role</dt>
            <dd className="text-muted-foreground">{scenario.learner_role}</dd>
          </div>
          <div>
            <dt className="font-medium">The tutor&apos;s role</dt>
            <dd className="text-muted-foreground">{scenario.tutor_role}</dd>
          </div>
        </dl>
      </section>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">Useful phrases</h2>
        <p className="text-xs text-muted-foreground">Select one to add it to your message.</p>
        <ul className="space-y-1.5">
          {scenario.phrases.map((phrase) => (
            <li key={phrase.german}>
              <button
                type="button"
                className="w-full rounded-xl border bg-background px-3 py-2 text-left text-sm hover:border-primary/50 hover:bg-secondary/60"
                onClick={() => onPhrase(phrase.german.replace(/\s*…\s*$/, " "))}
              >
                <span lang="de" className="block font-medium">
                  {phrase.german}
                </span>
                <span className="block text-muted-foreground">{phrase.english}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {!scenario.reviewed && (
        <p className="text-xs text-muted-foreground">
          This scenario is original DeutschAI material that a German teacher hasn&apos;t reviewed
          yet.
        </p>
      )}
    </aside>
  );
}
