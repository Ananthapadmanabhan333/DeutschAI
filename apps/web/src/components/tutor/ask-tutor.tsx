"use client";

import { explanationLanguages } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import { Input } from "@deutschai/ui/input";
import { Spinner } from "@deutschai/ui/spinner";
import { Textarea } from "@deutschai/ui/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightLeftIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";

import {
  runTool,
  tutorKeys,
  useTeachingContext,
  type ToolName,
  type ToolRequest,
  type TutorMessage,
} from "@/lib/api/queries";
import { enterClass } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { AiNote, AnswerView, KindBadge, tutorErrorMessage } from "./answer-view";
import { TutorAvatar, TypingIndicator } from "./presence";

interface ToolSpec {
  name: ToolName;
  label: string;
  field: string;
  hint: string;
  placeholder: string;
  max: number;
  multiline: boolean;
  german: boolean;
  submit: string;
}

export const TOOLS: ToolSpec[] = [
  {
    name: "correct",
    label: "Correct my German",
    field: "Your German sentence or short text",
    hint: "The tutor changes only what's wrong and explains each change.",
    placeholder: "Ich habe gestern nach Berlin gefahren.",
    max: 1000,
    multiline: true,
    german: true,
    submit: "Check",
  },
  {
    name: "grammar",
    label: "Explain grammar",
    field: "Your grammar question",
    hint: "Ask about any grammar point, in your own words.",
    placeholder: "When do I use sein instead of haben in the Perfekt?",
    max: 500,
    multiline: true,
    german: false,
    submit: "Explain",
  },
  {
    name: "translate",
    label: "Translate",
    field: "Text to translate",
    hint: "You get the translation, other ways to say it, and notes that teach something.",
    placeholder: "Where is the train station?",
    max: 1000,
    multiline: true,
    german: false,
    submit: "Translate",
  },
  {
    name: "word",
    label: "Explain a word",
    field: "A German word or short phrase",
    hint: "Article, plural, meanings and examples, beside the reviewed DeutschAI entry when there is one.",
    placeholder: "Haus",
    max: 80,
    multiline: false,
    german: true,
    submit: "Explain",
  },
  {
    name: "sentence",
    label: "Say it in German",
    field: "What you want to say",
    hint: "Write it in any language, with German words you want to use.",
    placeholder: "I'd like to book a table for two tonight",
    max: 500,
    multiline: true,
    german: false,
    submit: "Build sentences",
  },
  {
    name: "exercises",
    label: "Practise",
    field: "Topic to practise",
    hint: "A short set of exercises at your level. Practice only: nothing is graded.",
    placeholder: "Dative prepositions",
    max: 200,
    multiline: false,
    german: false,
    submit: "Create exercises",
  },
];

function request(tool: ToolName, text: string, toGerman: boolean): ToolRequest {
  switch (tool) {
    case "correct":
      return { tool, text };
    case "grammar":
      return { tool, question: text };
    case "translate":
      return { tool, text, direction: toGerman ? "to_german" : "from_german" };
    case "word":
      return { tool, word: text };
    case "sentence":
      return { tool, idea: text };
    case "exercises":
      return { tool, topic: text };
  }
}

/** The tutor's tools on one desk: pick a tool, ask, and read the answer below. Every request
 * and answer is kept in this conversation. */
export function AskTutor({
  conversationId,
  messages,
  initialTool = "correct",
}: {
  conversationId: string | null;
  messages: TutorMessage[];
  initialTool?: ToolName;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const context = useTeachingContext();
  const [tool, setTool] = useState<ToolName>(initialTool);
  const [text, setText] = useState("");
  const [toGerman, setToGerman] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Answers asked for on this page rise into place once; the stored history stays still.
  const [fresh, setFresh] = useState<ReadonlySet<string>>(() => new Set());
  const fieldId = useId();
  const hintId = useId();
  const results = useRef<HTMLDivElement>(null);
  const spec = TOOLS.find((t) => t.name === tool)!;
  const language =
    explanationLanguages.find((l) => l.id === context.data?.explanation_language)?.label ??
    "English";

  const pairs = useMemo(() => {
    const byRequest = new Map(messages.filter((m) => m.reply_to_id).map((m) => [m.reply_to_id, m]));
    return messages
      .filter((m) => m.role === "user")
      .map((request) => ({ request, answer: byRequest.get(request.id) }))
      .reverse();
  }, [messages]);

  async function submit() {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await runTool(request(tool, value, toGerman), conversationId);
      const id = result.conversation.id;
      setFresh((ids) => new Set(ids).add(result.request.id));
      queryClient.setQueryData<TutorMessage[]>(tutorKeys.messages(id), (old) => [
        ...(old ?? (conversationId ? messages : [])),
        result.request,
        result.answer,
      ]);
      void queryClient.invalidateQueries({ queryKey: tutorKeys.conversations });
      setText("");
      if (!conversationId) {
        router.replace(`/tutor/${id}?tool=${tool}`);
      } else {
        results.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } catch (e) {
      setError(tutorErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const field = {
    id: fieldId,
    value: text,
    maxLength: spec.max,
    disabled: busy,
    placeholder: spec.placeholder,
    "aria-describedby": hintId,
    lang: spec.german || (tool === "translate" && !toGerman) ? "de" : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setText(event.target.value),
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div role="tablist" aria-label="Tutor tools" className="flex flex-wrap gap-2">
        {TOOLS.map((t) => (
          <button
            key={t.name}
            role="tab"
            type="button"
            aria-selected={tool === t.name}
            onClick={() => {
              setTool(t.name);
              setError(null);
            }}
            className={cn(
              "h-10 rounded-full border bg-card px-4 text-sm font-medium shadow-card transition-colors hover:border-input",
              tool === t.name &&
                "border-primary bg-primary text-primary-foreground hover:border-primary",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={spec.label}>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <label htmlFor={fieldId} className="text-sm font-medium">
              {spec.field}
            </label>
            {tool === "translate" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8"
                onClick={() => setToGerman((v) => !v)}
              >
                <ArrowRightLeftIcon aria-hidden />
                {toGerman ? `${language} → German` : `German → ${language}`}
                <span className="sr-only">, switch direction</span>
              </Button>
            )}
          </div>
          {spec.multiline ? (
            <Textarea
              {...field}
              rows={3}
              className="resize-y"
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  void submit();
                }
              }}
            />
          ) : (
            <Input {...field} autoComplete="off" />
          )}
          <p id={hintId} className="text-sm text-muted-foreground">
            {spec.hint}
          </p>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || !text.trim()}>
            {busy && <Spinner className="size-4" />}
            {busy ? "Asking the tutor…" : spec.submit}
          </Button>
        </form>
      </div>

      <div ref={results} className="scroll-mt-6 space-y-6">
        {busy && (
          // Outside the live region: the button already says the tutor is being asked, so
          // only the answer itself is announced, as before.
          <div
            className={cn("flex items-center gap-3 rounded-xl border bg-card p-5", enterClass)}
            data-pending
          >
            <TutorAvatar thinking />
            <TypingIndicator label="The tutor is thinking…" />
          </div>
        )}
        <div className="space-y-6" aria-live="polite">
          {pairs.map(({ request, answer }) => (
            <article
              key={request.id}
              className={cn(
                "space-y-4 rounded-xl border bg-card p-5",
                fresh.has(request.id) && enterClass,
              )}
            >
              <header className="space-y-2">
                <KindBadge kind={request.kind} />
                <p
                  className="text-muted-foreground"
                  lang={request.kind === "correction" ? "de" : undefined}
                >
                  {request.content}
                </p>
              </header>
              {answer ? (
                <>
                  <AnswerView answer={answer} request={request} />
                  <AiNote model={answer.model} report={{ feature: "tutor", sourceId: answer.id }} />
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No answer was stored for this request.
                </p>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
