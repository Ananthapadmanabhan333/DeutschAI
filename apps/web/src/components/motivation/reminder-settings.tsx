"use client";

import { Button } from "@deutschai/ui/button";
import { Checkbox } from "@deutschai/ui/checkbox";
import { ErrorState, errorMessage } from "@deutschai/ui/error-state";
import { Input } from "@deutschai/ui/input";
import { Label } from "@deutschai/ui/label";
import { RadioGroup } from "@deutschai/ui/radio-group";
import { Skeleton } from "@deutschai/ui/skeleton";
import { Spinner } from "@deutschai/ui/spinner";
import { useState } from "react";
import { toast } from "sonner";

import { ChoiceCard } from "@/components/profile/choice-card";
import {
  type ReminderSettings,
  useReminderSettings,
  useSaveReminderSettings,
} from "@/lib/api/queries";

const FREQUENCIES: { value: ReminderSettings["frequency"]; title: string; description: string }[] =
  [
    { value: "daily", title: "Daily", description: "At most one learning reminder a day." },
    { value: "fewer", title: "Fewer", description: "At most one every three days." },
    { value: "off", title: "Off", description: "No learning reminders." },
  ];

/** When learning reminders may come (PRD GAM-FR-06). Times are in the time zone of your profile. */
export function ReminderSettingsForm() {
  const settings = useReminderSettings();
  if (settings.isPending) return <Skeleton className="h-48 rounded-lg" />;
  if (settings.isError)
    return <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />;
  return <Editor initial={settings.data} />;
}

function Editor({ initial }: { initial: ReminderSettings }) {
  const save = useSaveReminderSettings();
  const [values, setValues] = useState(initial);
  const set = (patch: Partial<ReminderSettings>) => setValues((v) => ({ ...v, ...patch }));
  const off = values.frequency === "off";
  return (
    <form
      className="max-w-xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(values, {
          onSuccess: () => toast.success("Reminder settings saved"),
          onError: (error) => toast.error(errorMessage(error)),
        });
      }}
    >
      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-medium">How often</legend>
        <RadioGroup
          value={values.frequency}
          onValueChange={(v) => set({ frequency: v as ReminderSettings["frequency"] })}
          className="grid gap-2 sm:grid-cols-3"
        >
          {FREQUENCIES.map((f) => (
            <ChoiceCard
              key={f.value}
              id={`reminders-${f.value}`}
              value={f.value}
              title={f.title}
              description={f.description}
              selected={values.frequency === f.value}
            />
          ))}
        </RadioGroup>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-3">
        <TimeField
          id="remind-at"
          label="Remind me from"
          value={values.remind_at}
          disabled={off}
          onChange={(remind_at) => set({ remind_at })}
        />
        <TimeField
          id="quiet-from"
          label="Quiet from"
          value={values.quiet_from}
          disabled={off}
          onChange={(quiet_from) => set({ quiet_from })}
        />
        <TimeField
          id="quiet-until"
          label="Quiet until"
          value={values.quiet_until}
          disabled={off}
          onChange={(quiet_until) => set({ quiet_until })}
        />
      </div>
      <div className="flex items-start gap-3">
        <Checkbox
          id="weekly-summary"
          checked={values.weekly_summary ?? true}
          onCheckedChange={(checked) => set({ weekly_summary: checked === true })}
        />
        <div className="space-y-0.5">
          <Label htmlFor="weekly-summary">Weekly summary on Mondays</Label>
          <p className="text-sm text-muted-foreground">
            Last week&apos;s practice and next week&apos;s focus, once a week, even when daily
            reminders are off.
          </p>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">
        A reminder comes only when today&apos;s goal isn&apos;t met yet, never in quiet hours, and
        always as a notice here in the app. On Android it can also arrive as a notification if you
        turn that on in the app.
      </p>
      <Button type="submit" disabled={save.isPending}>
        {save.isPending && <Spinner label="Saving" />}
        Save reminder settings
      </Button>
    </form>
  );
}

function TimeField({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="time"
        step={60}
        required
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.slice(0, 5))}
      />
    </div>
  );
}
