"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import { Alert, AlertDescription, AlertTitle } from "@deutschai/ui/alert";
import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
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
import { Textarea } from "@deutschai/ui/textarea";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  RecordingCheck,
  clock,
  parseSegments,
  segmentsToText,
  type Segment,
} from "@/components/audio-review";
import { LifecycleActions } from "@/components/lifecycle-actions";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import {
  can,
  useAudioLink,
  useDraftTranscript,
  useItem,
  useMe,
  useReplaceAudioFile,
  useUpdate,
  type AudioAsset,
} from "@/lib/admin-api";

const LICENCES = [
  { value: "owned", label: "Recorded for DeutschAI" },
  { value: "cc_by_4", label: "CC BY 4.0" },
  { value: "cc_by_sa_4", label: "CC BY-SA 4.0" },
  { value: "cc0", label: "CC0 1.0" },
  { value: "public_domain", label: "Public domain" },
] as const;
const NONE = "none";

export default function RecordingPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const asset = useItem<AudioAsset>("audio", id);
  const link = useAudioLink(asset.data);
  if (asset.isPending) return <Skeleton className="h-96" />;
  if (asset.isError)
    return (
      <ErrorState
        title="This recording didn't load"
        error={asset.error}
        onRetry={() => void asset.refetch()}
      />
    );
  const a = asset.data;
  const editable = can(me, "content:write") && a.status === "draft";
  const segments = a.segments as unknown as Segment[];
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/audio" className="underline-offset-4 hover:underline">
            Recordings · {a.cefr_level}
          </Link>
        }
        title={a.title}
        actions={<StatusBadge status={a.status} submittedAt={a.submitted_at} />}
      />
      {a.purpose === "exam" && (
        <p className="mb-4 text-sm text-muted-foreground">
          Exam recording: used only in exam papers, so a computer-generated voice is allowed
          {a.is_synthetic ? " (this one is computer-generated, and learners are told)" : ""}. Lesson
          audio must be recorded by people.
        </p>
      )}
      <LifecycleActions
        type="audio"
        item={a}
        label={`"${a.title}"`}
        onDeleted={() => router.replace("/audio")}
      />
      {a.review_note && (
        <p className="mt-2 text-sm text-muted-foreground">Review note: {a.review_note}</p>
      )}

      {a.status === "draft" && a.publish_blockers.length > 0 && (
        <Alert className="mt-6">
          <AlertTitle>Before this can be published</AlertTitle>
          <AlertDescription>
            <ul className="list-disc space-y-1 pl-5">
              {a.publish_blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      <section aria-labelledby="file-title" className="mt-8 space-y-4">
        <h2 id="file-title" className="text-xl font-semibold">
          Recording
        </h2>
        {a.has_file ? (
          <>
            <p className="text-sm text-muted-foreground">
              {a.duration_ms ? clock(a.duration_ms) : "Length unknown"}
              {a.mime ? ` · ${a.mime}` : ""}
              {a.size_bytes ? ` · ${Math.round(a.size_bytes / 1024)} KB` : ""}
              {a.sha256 ? ` · checksum ${a.sha256.slice(0, 12)}` : ""}
            </p>
            {link.isPending ? (
              <Skeleton className="h-12" />
            ) : link.isError ? (
              <ErrorState
                title="The recording couldn't be loaded"
                error={link.error}
                onRetry={() => void link.refetch()}
              />
            ) : (
              <RecordingCheck src={link.data} title={a.title} segments={segments} />
            )}
          </>
        ) : (
          <p>
            {a.purpose === "exam"
              ? "This is an exam listening script. It gets its file from the exam voices command (python -m deutschai.exam_audio, computer-generated voices), or a person's recording can be uploaded here."
              : "This is still a script. It can be published once a person has recorded it and the recording is uploaded here."}
          </p>
        )}
        {editable && <FileActions asset={a} />}
      </section>

      {editable ? (
        // remounts with the server's copy after a save or a new draft transcript
        <DetailsForm key={`${a.sha256}-${a.updated_at}`} asset={a} />
      ) : (
        <DetailsView asset={a} />
      )}
    </>
  );
}

function FileActions({ asset }: { asset: AudioAsset }) {
  const replace = useReplaceAudioFile(asset.id);
  const draft = useDraftTranscript(asset.id);
  const [file, setFile] = useState<File | null>(null);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    replace.mutate(file, {
      onSuccess: () => {
        toast.success(asset.has_file ? "Recording replaced" : "Recording uploaded");
        setFile(null);
      },
      onError: (e) => toast.error(errorMessage(e)),
    });
  }
  return (
    <div className="flex flex-wrap items-end gap-6 rounded-lg border border-dashed p-4">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="space-y-2">
          <Label htmlFor="replace-file">
            {asset.has_file ? "Replace the file" : "Upload the recording"}
          </Label>
          <Input
            id="replace-file"
            type="file"
            accept="audio/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <Button type="submit" variant="outline" disabled={!file || replace.isPending}>
          {replace.isPending && <Spinner label="Uploading" />}
          Upload
        </Button>
      </form>
      {asset.has_file && (
        <div className="space-y-2">
          <p className="max-w-sm text-sm text-muted-foreground">
            Speech recognition can draft the transcript and sentence timings. It replaces what is
            below; check every word against the recording.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={draft.isPending}
            onClick={() =>
              draft.mutate(undefined, {
                onSuccess: () => toast.success("Draft transcript ready to check"),
                onError: (e) => toast.error(errorMessage(e)),
              })
            }
          >
            {draft.isPending && <Spinner label="Transcribing" />}
            Draft the transcript
          </Button>
        </div>
      )}
    </div>
  );
}

function DetailsForm({ asset }: { asset: AudioAsset }) {
  const update = useUpdate<Record<string, unknown>, AudioAsset>("audio", asset.id);
  const [title, setTitle] = useState(asset.title);
  const [level, setLevel] = useState<string>(asset.cefr_level);
  const [transcript, setTranscript] = useState(asset.transcript);
  const [segmentText, setSegmentText] = useState(
    segmentsToText(asset.segments as unknown as Segment[]),
  );
  const [speakers, setSpeakers] = useState(asset.speakers.join(", "));
  const [synthetic, setSynthetic] = useState(asset.is_synthetic);
  const [licence, setLicence] = useState<string>(asset.licence ?? NONE);
  const [licenceUrl, setLicenceUrl] = useState(asset.licence_url ?? "");
  const [attribution, setAttribution] = useState(asset.attribution ?? "");
  const [sourceUrl, setSourceUrl] = useState(asset.source_url ?? "");
  const [notes, setNotes] = useState(asset.notes ?? "");
  const [segmentError, setSegmentError] = useState<string | null>(null);
  const parsed = parseSegments(segmentText);

  function submit(event: FormEvent) {
    event.preventDefault();
    if ("badLine" in parsed) {
      setSegmentError(
        `Line ${parsed.badLine} isn't "start end text", for example: 0.0 2.4 Guten Tag!`,
      );
      return;
    }
    setSegmentError(null);
    const blank = (v: string) => (v.trim() ? v.trim() : null);
    update.mutate(
      {
        title,
        cefr_level: level,
        transcript,
        segments: parsed.segments,
        speakers: speakers
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        is_synthetic: synthetic,
        licence: licence === NONE ? null : licence,
        licence_url: blank(licenceUrl),
        attribution: blank(attribution),
        source_url: blank(sourceUrl),
        notes: blank(notes),
      },
      {
        onSuccess: () => toast.success("Saved"),
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-6" aria-labelledby="details-title">
      <h2 id="details-title" className="text-xl font-semibold">
        Transcript and licence
      </h2>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <div className="space-y-2">
          <Label htmlFor="rec-title">Title</Label>
          <Input id="rec-title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rec-level">Level</Label>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id="rec-level" className="w-full">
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
      <div className="space-y-2">
        <Label htmlFor="rec-transcript">Transcript, word for word</Label>
        <Textarea
          id="rec-transcript"
          lang="de"
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          rows={5}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="rec-segments">Timed sentences, one per line: start end text</Label>
        <Textarea
          id="rec-segments"
          lang="de"
          value={segmentText}
          onChange={(e) => setSegmentText(e.target.value)}
          rows={Math.max(4, segmentText.split("\n").length + 1)}
          className="font-mono text-sm"
          aria-invalid={segmentError !== null}
          aria-describedby="rec-segments-help"
        />
        <p id="rec-segments-help" className="text-sm text-muted-foreground">
          Seconds, for example <code>0.0 2.4 Guten Tag!</code>. Learners replay and shadow each
          sentence, so play them above and check where each one starts and ends.
        </p>
        {segmentError && (
          <p role="alert" className="text-sm text-destructive">
            {segmentError}
          </p>
        )}
      </div>
      <div className="space-y-2">
        <Label htmlFor="rec-speakers">Speakers (comma separated)</Label>
        <Input id="rec-speakers" value={speakers} onChange={(e) => setSpeakers(e.target.value)} />
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="rec-synthetic"
          checked={synthetic}
          onCheckedChange={(v) => setSynthetic(v === true)}
        />
        <Label htmlFor="rec-synthetic">
          Computer-generated voice (lesson audio must be recorded by a person)
        </Label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="rec-licence">Licence</Label>
          <Select value={licence} onValueChange={setLicence}>
            <SelectTrigger id="rec-licence" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Not set</SelectItem>
              {LICENCES.map((l) => (
                <SelectItem key={l.value} value={l.value}>
                  {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="rec-licence-url">Licence link</Label>
          <Input
            id="rec-licence-url"
            type="url"
            value={licenceUrl}
            onChange={(e) => setLicenceUrl(e.target.value)}
            placeholder="https://creativecommons.org/licenses/by/4.0/"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rec-attribution">Attribution, as learners will see it</Label>
          <Input
            id="rec-attribution"
            value={attribution}
            onChange={(e) => setAttribution(e.target.value)}
            placeholder="Recording by … on Tatoeba"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rec-source">Source link</Label>
          <Input
            id="rec-source"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="rec-notes">Notes for reviewers</Label>
        <Textarea id="rec-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <Button type="submit" disabled={update.isPending}>
        {update.isPending && <Spinner label="Saving" />}
        Save
      </Button>
    </form>
  );
}

function DetailsView({ asset }: { asset: AudioAsset }) {
  const licence = LICENCES.find((l) => l.value === asset.licence)?.label ?? "Not set";
  return (
    <section aria-labelledby="details-title" className="mt-10 space-y-4">
      <h2 id="details-title" className="text-xl font-semibold">
        Transcript and licence
      </h2>
      <p lang="de" className="whitespace-pre-line">
        {asset.transcript || "No transcript yet."}
      </p>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
        <dt className="text-muted-foreground">Speakers</dt>
        <dd>{asset.speakers.join(", ") || "Not set"}</dd>
        <dt className="text-muted-foreground">Voice</dt>
        <dd>{asset.is_synthetic ? "Computer-generated" : "Recorded by a person"}</dd>
        <dt className="text-muted-foreground">Licence</dt>
        <dd>
          {asset.licence_url ? (
            <a href={asset.licence_url} className="underline" rel="license noreferrer">
              {licence}
            </a>
          ) : (
            licence
          )}
        </dd>
        <dt className="text-muted-foreground">Attribution</dt>
        <dd>{asset.attribution ?? "None"}</dd>
        <dt className="text-muted-foreground">Source</dt>
        <dd>
          {asset.source_url ? (
            <a href={asset.source_url} className="break-all underline" rel="noreferrer">
              {asset.source_url}
            </a>
          ) : (
            "None"
          )}
        </dd>
        {asset.notes && (
          <>
            <dt className="text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-line">{asset.notes}</dd>
          </>
        )}
      </dl>
    </section>
  );
}
