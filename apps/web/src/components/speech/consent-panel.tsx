"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { Label } from "@deutschai/ui/label";
import { useState } from "react";

import { type SpeechConsent, useSetSpeechConsent } from "@/lib/api/queries";

import { speechErrorMessage } from "./errors";

/** Asks for consent to voice processing (needed to record) and, separately, to keeping
 * recordings for replay. Also used to change or withdraw both. */
export function ConsentPanel({ consent }: { consent: SpeechConsent }) {
  const save = useSetSpeechConsent();
  const [keep, setKeep] = useState(consent.keep_recordings || !consent.processing);
  const given = consent.processing;
  return (
    <section
      aria-labelledby="consent-heading"
      className="max-w-prose space-y-4 rounded-2xl border bg-card p-5 shadow-card"
    >
      <h2 id="consent-heading" className="text-lg font-semibold">
        {given ? "Your voice settings" : "Before you start speaking"}
      </h2>
      <ul className="list-disc space-y-1.5 pl-5 text-sm">
        {consent.text.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <div className="flex items-start gap-2">
        <Checkbox
          id="keep-recordings"
          checked={keep}
          onCheckedChange={(v) => setKeep(v === true)}
        />
        <Label htmlFor="keep-recordings" className="leading-snug font-normal">
          Keep my recordings for {consent.retention_days} days so I can replay them
        </Label>
      </div>
      {save.isError && (
        <p role="alert" className="text-sm text-destructive">
          {speechErrorMessage(save.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate({ processing: true, keep_recordings: keep })}
        >
          {given ? "Save" : "Allow voice processing"}
        </Button>
        {given && (
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending}
            onClick={() => save.mutate({ processing: false, keep_recordings: false })}
          >
            Withdraw consent and delete recordings
          </Button>
        )}
      </div>
    </section>
  );
}
