"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import { Badge } from "@deutschai/ui/badge";
import { Button } from "@deutschai/ui/button";
import { EmptyState } from "@deutschai/ui/empty-state";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { AudioLinesIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { clock } from "@/components/audio-review";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { can, useList, useMe, useUploadAudio, type AudioAsset } from "@/lib/admin-api";

export default function RecordingsPage() {
  const { data: me } = useMe();
  const recordings = useList<AudioAsset>("audio");
  const items = [...(recordings.data?.items ?? [])].sort(
    (a, b) => a.cefr_level.localeCompare(b.cefr_level) || a.title.localeCompare(b.title),
  );
  return (
    <>
      <PageHeader
        title="Recordings"
        description="Audio for listening lessons and dictation. Lesson audio is recorded by people: each file needs a checked transcript, timed sentences and its licence before it can be published."
      />
      {recordings.isPending ? (
        <Skeleton className="h-40" />
      ) : recordings.isError ? (
        <ErrorState error={recordings.error} onRetry={() => void recordings.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={AudioLinesIcon}
          title="No recordings yet"
          description="Upload one below, or import the listening files."
        />
      ) : (
        <ul className="divide-y rounded-2xl border bg-card shadow-card">
          {items.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
              <span className="font-heading text-sm font-semibold text-muted-foreground">
                {r.cefr_level}
              </span>
              <Link
                href={`/audio/${r.id}`}
                className="min-w-0 flex-1 font-medium text-primary underline-offset-4 hover:underline"
              >
                {r.title}
              </Link>
              {r.has_file ? (
                <span className="text-sm tabular-nums text-muted-foreground">
                  {r.duration_ms ? clock(r.duration_ms) : ""}
                </span>
              ) : (
                <Badge variant="outline">Script: needs recording</Badge>
              )}
              {r.purpose === "exam" && <Badge variant="secondary">Exam</Badge>}
              <StatusBadge status={r.status} submittedAt={r.submitted_at} />
            </li>
          ))}
        </ul>
      )}
      {can(me, "content:write") && <UploadForm />}
    </>
  );
}

function UploadForm() {
  const router = useRouter();
  const upload = useUploadAudio();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState("A1");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    upload.mutate(
      { file, title, level },
      {
        onSuccess: (asset) => {
          toast.success("Recording uploaded");
          router.push(`/audio/${asset.id}`);
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }
  return (
    <form onSubmit={submit} className="mt-8 space-y-4 rounded-lg border border-dashed p-4">
      <h2 className="font-semibold">Upload a recording</h2>
      <p className="text-sm text-muted-foreground">
        MP3, M4A, AAC, OGG, WAV or WebM, up to 30 MB and 15 minutes. Upload only audio you may use:
        recorded for DeutschAI, or under an open licence you will name on the next page.
      </p>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]">
        <div className="space-y-2">
          <Label htmlFor="audio-file">File</Label>
          <Input
            id="audio-file"
            type="file"
            accept="audio/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="audio-title">Title</Label>
          <Input
            id="audio-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Im Café: bestellen"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="audio-level">Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id="audio-level" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {cefrLevels.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" disabled={upload.isPending || !file}>
        {upload.isPending && <Spinner label="Uploading" />}
        Upload
      </Button>
    </form>
  );
}
