"use client";

import { ErrorState } from "@deutschai/ui/error-state";
import { useParams } from "next/navigation";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { AskTutor } from "@/components/tutor/ask-tutor";
import { BackToTutor } from "@/components/tutor/back-link";
import { RolePlay } from "@/components/tutor/role-play";
import { useConversation, useConversationMessages, useScenarios } from "@/lib/api/queries";

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const conversation = useConversation(id);
  const messages = useConversationMessages(id);
  const scenarios = useScenarios();

  if (conversation.isPending || messages.isPending) return <PageSkeleton />;
  if (conversation.isError || messages.isError)
    return (
      <ErrorState
        title="This conversation didn't load"
        error={conversation.error ?? messages.error}
        onRetry={() => {
          void conversation.refetch();
          void messages.refetch();
        }}
      />
    );

  const data = conversation.data;
  if (data.mode === "qa") {
    return (
      <>
        <BackToTutor />
        <PageHeader title="Ask the tutor" description={data.title ?? undefined} />
        <AskTutor conversationId={data.id} messages={messages.data} />
      </>
    );
  }
  const scenario = scenarios.data?.find((s) => s.code === data.scenario_code);
  return (
    <>
      <BackToTutor />
      <PageHeader
        title={scenario?.title ?? data.title ?? "Conversation"}
        description={scenario?.summary}
      />
      <RolePlay conversation={data} scenario={scenario} messages={messages.data} />
    </>
  );
}
