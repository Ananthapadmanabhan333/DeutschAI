"use client";

import { explanationLanguages, formatRelative } from "@deutschai/domain";
import { Button } from "@deutschai/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@deutschai/ui/dialog";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { BotIcon, MessagesSquareIcon, PenLineIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { StudioHeader } from "@/components/app-shell/studio-header";
import { IconTile } from "@deutschai/ui/icon-tile";
import { TOOLS } from "@/components/tutor/ask-tutor";
import { tutorErrorMessage } from "@/components/tutor/answer-view";
import { KnowledgeGraphPanel } from "@/components/tutor/knowledge-graph-panel";
import { TutorChamberPanel } from "@/components/universe/tutor-chamber-panel";
import {
  useConversations,
  useDeleteConversation,
  useScenarios,
  useStartConversation,
  useTeachingContext,
  type Conversation,
  type Scenario,
} from "@/lib/api/queries";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export default function TutorPage() {
  return (
    <>
      <StudioHeader
        icon={BotIcon}
        title="AI Tutor"
        description="Your personal German assistant: practise real conversations with every sentence checked, or ask about grammar, words and translations."
      />
      <TeachingLine />
      <TutorChamberPanel />
      <div className="space-y-12">
        <KnowledgeGraphPanel />
        <Tools />
        <Scenarios />
        <RecentConversations />
      </div>
    </>
  );
}

function TeachingLine() {
  const context = useTeachingContext();
  if (!context.data) return <div className="mb-8 h-5" />;
  const language =
    explanationLanguages.find((l) => l.id === context.data.explanation_language)?.label ??
    "English";
  return (
    <p className="mb-8 max-w-prose text-sm text-muted-foreground">
      {context.data.level_is_known
        ? `Answers are pitched at ${context.data.level} and explained in ${language}.`
        : `Answers are pitched at A1 until you set your level, and explained in ${language}.`}{" "}
      <Link href="/settings" className="text-primary underline-offset-4 hover:underline">
        Change in settings
      </Link>
    </p>
  );
}

function Tools() {
  return (
    <section aria-labelledby="tools-heading" className="space-y-4">
      <h2 id="tools-heading" className="text-2xl font-semibold">
        Ask the tutor
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <li key={tool.name}>
            <Link
              href={`/tutor/ask?tool=${tool.name}`}
              className="flex h-full flex-col gap-2 rounded-2xl border bg-card p-5 shadow-card transition-[border-color,box-shadow] hover:border-input hover:shadow-raised"
            >
              <IconTile icon={PenLineIcon} tone="sage" size="sm" />
              <span className="font-heading text-lg font-semibold">{tool.label}</span>
              <span className="text-sm text-muted-foreground">{tool.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Scenarios() {
  const scenarios = useScenarios();
  const context = useTeachingContext();
  const start = useStartConversation();
  const router = useRouter();
  const [starting, setStarting] = useState<string | null>(null);
  const level = context.data?.level ?? "A1";

  function begin(scenario: Scenario) {
    setStarting(scenario.code);
    start.mutate(
      { mode: "role_play", scenario_code: scenario.code },
      {
        onSuccess: (conversation) => router.push(`/tutor/${conversation.id}`),
        onError: (e) => {
          toast.error(tutorErrorMessage(e));
          setStarting(null);
        },
      },
    );
  }

  return (
    <section aria-labelledby="scenarios-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="scenarios-heading" className="text-2xl font-semibold">
          Practise a conversation
        </h2>
        <p className="max-w-prose text-sm text-muted-foreground">
          The tutor plays a role and answers in German at your level. Each of your messages is
          checked, and the corrections appear right under it.
        </p>
      </div>
      {scenarios.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : scenarios.isError ? (
        <ErrorState error={scenarios.error} onRetry={() => void scenarios.refetch()} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {scenarios.data.map((scenario) => {
            const above = LEVELS.indexOf(scenario.min_level) > LEVELS.indexOf(level);
            return (
              <li
                key={scenario.code}
                className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-card"
              >
                <div className="flex-1 space-y-1">
                  <h3 className="font-heading text-lg font-semibold">{scenario.title}</h3>
                  <p className="text-sm text-muted-foreground">{scenario.summary}</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {above ? `Best from ${scenario.min_level}` : `From ${scenario.min_level}`}
                  </span>
                  <Button
                    size="sm"
                    className="rounded-full px-4"
                    disabled={starting !== null}
                    onClick={() => begin(scenario)}
                    aria-label={`Start: ${scenario.title}`}
                  >
                    {starting === scenario.code ? "Starting…" : "Start"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        The scenarios are original DeutschAI material. A German teacher hasn&apos;t reviewed them
        yet.
      </p>
    </section>
  );
}

function RecentConversations() {
  const conversations = useConversations();
  const items = conversations.data?.pages.flatMap((p) => p.items) ?? [];
  const [deleting, setDeleting] = useState<Conversation | null>(null);
  const remove = useDeleteConversation();

  return (
    <section aria-labelledby="recent-heading" className="space-y-4">
      <h2 id="recent-heading" className="text-2xl font-semibold">
        Your conversations
      </h2>
      {conversations.isPending ? (
        <Skeleton className="h-32 max-w-3xl" />
      ) : conversations.isError ? (
        <ErrorState error={conversations.error} onRetry={() => void conversations.refetch()} />
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing yet. Start a conversation or ask the tutor something, and it will be kept here.
        </p>
      ) : (
        <ul className="max-w-3xl divide-y rounded-2xl border bg-card shadow-card">
          {items.map((conversation) => (
            <li key={conversation.id} className="flex items-center gap-3 px-4 py-3">
              <MessagesSquareIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <Link href={`/tutor/${conversation.id}`} className="min-w-0 flex-1 hover:underline">
                <span className="block truncate font-medium">
                  {conversation.title ?? "Conversation"}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {conversation.mode === "qa" ? "Ask the tutor" : "Conversation practice"},{" "}
                  {formatRelative(conversation.last_message_at ?? conversation.created_at)}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Delete ${conversation.title ?? "conversation"}`}
                onClick={() => setDeleting(conversation)}
              >
                <Trash2Icon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {conversations.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          disabled={conversations.isFetchingNextPage}
          onClick={() => void conversations.fetchNextPage()}
        >
          Show older
        </Button>
      )}
      <Dialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{deleting?.title ?? "this conversation"}”?</DialogTitle>
            <DialogDescription>
              All its messages and corrections are deleted for good.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() =>
                deleting &&
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    toast.success("Conversation deleted");
                    setDeleting(null);
                  },
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              Delete conversation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
