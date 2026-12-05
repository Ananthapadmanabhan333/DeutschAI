"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { FormAlert } from "@/components/auth/form-alert";
import {
  ExamFields,
  LevelFields,
  PreferenceFields,
  RouteField,
} from "@/components/profile/profile-fields";
import {
  emptyProfile,
  profileSchema,
  suggestedTarget,
  toProfileInput,
  type ProfileValues,
  findRoute,
} from "@deutschai/domain";
import { Spinner } from "@deutschai/ui/spinner";
import { Button } from "@deutschai/ui/button";
import { Form } from "@deutschai/ui/form";
import { Progress } from "@deutschai/ui/progress";
import { errorMessage } from "@deutschai/ui/error-state";
import { useSaveProfile } from "@/lib/api/queries";
import { track } from "@/lib/analytics";

// The steps' names in the product event taxonomy (docs/ANALYTICS.md).
const STEP_KEYS = ["route", "level", "exam", "preferences"] as const;

const STEPS: { title: string; description: string; fields: (keyof ProfileValues)[] }[] = [
  {
    title: "Why are you learning German?",
    description: "Your route decides the level and the certificate you work towards.",
    fields: ["route"],
  },
  {
    title: "Where are you now, and where do you need to be?",
    description: "We suggested a target from your route. Change it if your situation is different.",
    fields: ["current_level", "target_level"],
  },
  {
    title: "Your exam",
    description: "Tell us which exam you plan to take, and when, if you know.",
    fields: ["target_exam", "exam_date"],
  },
  {
    title: "How you'll learn",
    description: "You can change all of this later in Settings.",
    fields: ["display_name", "explanation_language", "daily_goal_minutes"],
  },
];

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const save = useSaveProfile();
  const preselected = findRoute(useSearchParams().get("route"))?.id ?? "";
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      ...emptyProfile,
      route: preselected,
      target_level: suggestedTarget(preselected),
    },
  });
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  // Move focus to the new step's heading so screen reader users hear where they are.
  useEffect(() => {
    heading.current?.focus();
    track("onboarding_step_viewed", { step: STEP_KEYS[step]! });
  }, [step]);

  async function next() {
    if (!(await form.trigger(current.fields))) return;
    track("onboarding_step_completed", { step: STEP_KEYS[step]! });
    if (!last) return setStep((s) => s + 1);
    setError(null);
    try {
      await save.mutateAsync(toProfileInput(form.getValues()));
      toast.success("Profile saved");
      router.replace("/dashboard");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="w-full max-w-2xl">
      <div className="mb-10 space-y-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Step {step + 1} of {STEPS.length}
        </p>
        <Progress value={((step + 1) / STEPS.length) * 100} aria-label="Setup progress" />
      </div>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold outline-none">
        {current.title}
      </h1>
      <p className="mt-2 text-muted-foreground">{current.description}</p>

      <Form {...form}>
        <form
          noValidate
          className="mt-8"
          onSubmit={(event) => {
            event.preventDefault();
            void next();
          }}
        >
          {error && <FormAlert>{error}</FormAlert>}
          {step === 0 && <RouteField />}
          {step === 1 && <LevelFields />}
          {step === 2 && <ExamFields />}
          {step === 3 && <PreferenceFields />}

          <div className="mt-10 flex items-center gap-3 border-t pt-6">
            {step > 0 && (
              <Button type="button" variant="ghost" onClick={() => setStep((s) => s - 1)}>
                Back
              </Button>
            )}
            <Button type="submit" size="lg" className="ml-auto" disabled={save.isPending}>
              {save.isPending && <Spinner label="Saving" />}
              {last ? "Save and go to dashboard" : "Continue"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
