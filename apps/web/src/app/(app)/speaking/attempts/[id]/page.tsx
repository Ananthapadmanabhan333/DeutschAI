"use client";

import { formatRelative } from "@deutschai/domain";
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
import { ErrorState } from "@deutschai/ui/error-state";
import { Spinner } from "@deutschai/ui/spinner";
import { ArrowLeftIcon, PlayIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { PageSkeleton } from "@/components/app-shell/app-shell";
import { PageHeader } from "@/components/app-shell/page-header";
import { speechErrorMessage } from "@/components/speech/errors";
import { ListenButton } from "@/components/speech/listen-button";
import { SentenceResult } from "@/components/speech/sentence-result";
import { TaskResult } from "@/components/speech/task-result";
import {
  fetchRecording,
  type SpeechAttempt,
  useDeleteSpeechAttempt,
  useSpeechAttempt,
} from "@/lib/api/queries";

export default function SpeechAttemptPage() {
  const { id } = useParams<{ id: string }>();
  const attempt = useSpeechAttempt(id);
  if (attempt.isPending) return <PageSkeleton />;
  if (attempt.isError) return <ErrorState title="Recording not found" error={attempt.error} />;
  const a = attempt.data;
  const retry =
    a.kind === "task"
      ? `/speaking/tasks/${a.item_id}`
      : `/speaking/sets/${a.item_id.split("#")[0]}`;
  return (
    <>
      <Link
        href="/speaking"
        className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon className="size-4" aria-hidden /> Speaking
      </Link>
      <PageHeader
        title={a.title}
        description={`${a.level}, recorded ${formatRelative(a.created_at)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={retry}>
                <RotateCcwIcon aria-hidden /> Try again
              </Link>
            </Button>
            <DeleteButton attempt={a} />
          </div>
        }
      />
      <div className="max-w-3xl space-y-8">
        <div className="flex flex-wrap items-center gap-3">
          {a.has_recording && <MyRecording attempt={a} />}
          {a.target_text && <ListenButton text={a.target_text} label="Listen to the model" />}
        </div>
        {a.target_text && (
          <p lang="de" className="text-sm text-muted-foreground">
            The sentence: {a.target_text}
          </p>
        )}
        {a.kind === "task" ? <TaskResult attempt={a} /> : <SentenceResult attempt={a} />}
        {a.recording_expires_at && (
          <p className="text-xs text-muted-foreground">
            Your recording is deleted automatically {formatRelative(a.recording_expires_at)}.
          </p>
        )}
      </div>
    </>
  );
}

function MyRecording({ attempt }: { attempt: SpeechAttempt }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (url) return <audio controls autoPlay src={url} className="h-9" aria-label="Your recording" />;
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        disabled={loading}
        onClick={() => {
          setLoading(true);
          setError(null);
          fetchRecording(attempt.id)
            .then((blob) => setUrl(URL.createObjectURL(blob)))
            .catch((e: unknown) => setError(speechErrorMessage(e)))
            .finally(() => setLoading(false));
        }}
      >
        {loading ? <Spinner className="size-4" /> : <PlayIcon aria-hidden />}
        Play my recording
      </Button>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  );
}

function DeleteButton({ attempt }: { attempt: SpeechAttempt }) {
  const router = useRouter();
  const remove = useDeleteSpeechAttempt();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Trash2Icon aria-hidden /> Delete
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this recording?</DialogTitle>
            <DialogDescription>
              The result{attempt.has_recording ? " and the recording" : ""} will be deleted. This
              can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep it</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(attempt.id, {
                  onSuccess: () => {
                    toast.success("Recording deleted");
                    router.push("/speaking");
                  },
                  onError: (e) => toast.error(speechErrorMessage(e)),
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
