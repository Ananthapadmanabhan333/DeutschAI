"use client";

import { cefrLevels } from "@deutschai/design-tokens";
import {
  BriefcaseBusinessIcon,
  CompassIcon,
  GraduationCapIcon,
  HeartHandshakeIcon,
  HouseIcon,
  SparklesIcon,
  StethoscopeIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";

import { LevelLadder } from "@deutschai/ui/level-ladder";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@deutschai/ui/form";
import { Input } from "@deutschai/ui/input";
import { RadioGroup } from "@deutschai/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@deutschai/ui/select";
import {
  goalChoices,
  exams,
  explanationLanguages,
  findRoute,
  learnerRoutes,
  suggestedTarget,
  type ProfileValues,
  type RouteId,
} from "@deutschai/domain";

import { ChoiceCard } from "./choice-card";

const NONE = "none";

const routeIcons: Record<RouteId, LucideIcon> = {
  spouse: HeartHandshakeIcon,
  nursing: StethoscopeIcon,
  opportunity_card: CompassIcon,
  ausbildung: WrenchIcon,
  university: GraduationCapIcon,
  settlement: HouseIcon,
  skilled_worker: BriefcaseBusinessIcon,
  general: SparklesIcon,
};

export function RouteField() {
  const { control, setValue, getValues } = useFormContext<ProfileValues>();
  const route = useWatch({ control, name: "route" });
  const selected = findRoute(route);
  return (
    <FormField
      control={control}
      name="route"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="sr-only">Why are you learning German?</FormLabel>
          <FormControl>
            <RadioGroup
              value={field.value}
              onValueChange={(value) => {
                field.onChange(value);
                // Suggest the route's usual level unless the learner already chose one.
                if (!getValues("target_level")) setValue("target_level", suggestedTarget(value));
              }}
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            >
              {learnerRoutes.map((r) => (
                <ChoiceCard
                  key={r.id}
                  id={`route-${r.id}`}
                  value={r.id}
                  title={r.label}
                  description={r.summary}
                  aside={r.level ?? undefined}
                  icon={routeIcons[r.id]}
                  selected={field.value === r.id}
                />
              ))}
            </RadioGroup>
          </FormControl>
          {selected && <FormDescription>{selected.note}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function LevelFields() {
  const { control } = useFormContext<ProfileValues>();
  const [current, target] = useWatch({ control, name: ["current_level", "target_level"] });
  return (
    <div className="space-y-8">
      <FormField
        control={control}
        name="current_level"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Your German now</FormLabel>
            <FormDescription>
              If you have a certificate, choose its level. Otherwise, your best guess.
            </FormDescription>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid grid-cols-3 gap-2 sm:grid-cols-6"
              >
                {[NONE, ...cefrLevels.slice(0, 5)].map((value) => (
                  <ChoiceCard
                    key={value}
                    id={`current-${value}`}
                    value={value}
                    title={value === NONE ? "New" : value}
                    selected={field.value === value}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="target_level"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Level you need</FormLabel>
            <Select value={field.value || undefined} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger className="w-full sm:w-56">
                  <SelectValue placeholder="Choose a level" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {cefrLevels.map((level) => (
                  <SelectItem key={level} value={level}>
                    {level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <LevelLadder current={current === NONE ? null : (current ?? null)} target={target || null} />
    </div>
  );
}

export function ExamFields() {
  const { control } = useFormContext<ProfileValues>();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <FormField
        control={control}
        name="target_exam"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Exam</FormLabel>
            <Select
              value={field.value || NONE}
              onValueChange={(v) => field.onChange(v === NONE ? "" : v)}
            >
              <FormControl>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value={NONE}>Not decided yet</SelectItem>
                {exams.map((exam) => (
                  <SelectItem key={exam.id} value={exam.id}>
                    {exam.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormDescription>
              Check which exams your German mission or authority accepts.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="exam_date"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Exam date</FormLabel>
            <FormControl>
              <Input type="date" min={today} {...field} />
            </FormControl>
            <FormDescription>Optional. Leave empty if you haven&apos;t booked yet.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}

export function PreferenceFields() {
  const { control } = useFormContext<ProfileValues>();
  return (
    <div className="space-y-8">
      <FormField
        control={control}
        name="display_name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>What should we call you?</FormLabel>
            <FormControl>
              <Input autoComplete="given-name" className="sm:w-72" {...field} />
            </FormControl>
            <FormDescription>Optional. Shown only to you.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="explanation_language"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Explain grammar in</FormLabel>
            <FormControl>
              <RadioGroup
                value={field.value}
                onValueChange={field.onChange}
                className="grid grid-cols-2 gap-2 sm:grid-cols-5"
              >
                {explanationLanguages.map((language) => (
                  <ChoiceCard
                    key={language.id}
                    id={`language-${language.id}`}
                    value={language.id}
                    title={language.native}
                    description={language.id === "en" ? undefined : language.label}
                    selected={field.value === language.id}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="daily_goal_minutes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Daily practice</FormLabel>
            <FormControl>
              <RadioGroup
                value={String(field.value)}
                onValueChange={(v) => field.onChange(Number(v))}
                className="grid max-w-md grid-cols-3 gap-2"
              >
                {goalChoices(Number(field.value)).map((minutes) => (
                  <ChoiceCard
                    key={minutes}
                    id={`goal-${minutes}`}
                    value={String(minutes)}
                    title={`${minutes} min`}
                    selected={Number(field.value) === minutes}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
