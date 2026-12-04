"use client";

import { useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/app-shell/page-header";
import { AskTutor, TOOLS } from "@/components/tutor/ask-tutor";
import { BackToTutor } from "@/components/tutor/back-link";
import type { ToolName } from "@/lib/api/queries";

/** A new "Ask the tutor" conversation; it is created with the first answer. */
export default function AskTutorPage() {
  const requested = useSearchParams().get("tool");
  const tool = TOOLS.find((t) => t.name === requested)?.name ?? ("correct" satisfies ToolName);
  return (
    <>
      <BackToTutor />
      <PageHeader
        title="Ask the tutor"
        description="Corrections, grammar, translations, words and practice, at your level."
      />
      <AskTutor conversationId={null} messages={[]} initialTool={tool} />
    </>
  );
}
