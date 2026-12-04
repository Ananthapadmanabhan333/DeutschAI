"use client";

import { ApiError } from "@deutschai/api-client";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState } from "@deutschai/ui/error-state";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { useQueryClient } from "@tanstack/react-query";
import { DumbbellIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { PageHeader } from "@/components/app-shell/page-header";
import { PracticePlayer } from "@/components/insights/practice-player";
import { insightKeys, startPractice, usePracticeSession } from "@/lib/api/queries";

export default function PracticePage() {
  const params = useSearchParams();
  const sessionId = params.get("session");
  const topicId = params.get("topic");
  return (
    <>
      <PageHeader
        title="Practice"
        description="Short, ungraded sessions from exercises you have already done. Each question says why it was chosen."
      />
      {sessionId ? <Session id={sessionId} /> : <Start topicId={topicId} />}
    </>
  );
}

function Start({ topicId }: { topicId: string | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function begin() {
    setBusy(true);
    setError(null);
    try {
      const session = await startPractice(topicId);
      queryClient.setQueryData(insightKeys.practice(session.id), session);
      router.replace(`/practice?session=${session.id}`);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  }

  if (error instanceof ApiError && error.code === "practice_not_available") {
    return (
      <EmptyState
        icon={DumbbellIcon}
        title="Nothing to practise yet"
        description="Practice uses questions from exercises you have already done, so you never see a quiz's answers before taking it. Do a lesson's exercises first."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/courses">Choose a lesson</Link>
          </Button>
        }
        className="max-w-2xl"
      />
    );
  }
  return (
    <div className="max-w-2xl space-y-4 rounded-xl border bg-card p-6">
      <p className="text-lg font-medium">
        {topicId ? "Practise one topic" : "Eight questions, about five minutes"}
      </p>
      <p className="text-muted-foreground">
        {topicId
          ? "Questions on this grammar topic from exercises you have done."
          : "Chosen from exercises you have done. Nothing is graded, but your answers update your progress."}
      </p>
      {error !== null && <ErrorState title="Practice didn't start" error={error} />}
      <Button size="lg" disabled={busy} onClick={() => void begin()}>
        {busy && <Spinner className="size-4" />}
        Start practice
      </Button>
    </div>
  );
}

function Session({ id }: { id: string }) {
  const session = usePracticeSession(id);
  if (session.isPending) return <Skeleton className="h-80 max-w-2xl" />;
  if (session.isError)
    return (
      <ErrorState
        title="This practice session didn't load"
        error={session.error}
        onRetry={() => void session.refetch()}
      />
    );
  return <PracticePlayer key={session.data.id} session={session.data} />;
}
