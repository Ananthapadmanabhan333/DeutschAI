import {
  emptyProfile,
  suggestedTarget,
  toProfileInput,
  type ProfileValues,
} from "@deutschai/domain";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormAlert } from "@/components/auth/form-alert";
import {
  ExamSection,
  LevelSection,
  PreferencesSection,
  RouteSection,
} from "@/components/profile/profile-sections";
import { useProfileForm, type ProfileForm } from "@/components/profile/use-profile-form";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth";
import { takePendingRoute } from "@/lib/pending-route";
import { useSaveProfile } from "@/lib/queries";
import { track } from "@/lib/analytics";

// The steps' names in the product event taxonomy (docs/ANALYTICS.md).
const STEP_KEYS = ["route", "level", "exam", "preferences"] as const;

const STEPS: {
  title: string;
  description: string;
  fields: (keyof ProfileValues)[];
  Section: (p: { form: ProfileForm }) => React.ReactNode;
}[] = [
  {
    title: "Why are you learning German?",
    description: "Your route decides the level and the certificate you work towards.",
    fields: ["route"],
    Section: RouteSection,
  },
  {
    title: "Where are you now, and where do you need to be?",
    description: "We suggested a target from your route. Change it if your situation is different.",
    fields: ["current_level", "target_level"],
    Section: LevelSection,
  },
  {
    title: "Your exam",
    description: "Tell us which exam you plan to take, and when, if you know.",
    fields: ["target_exam", "exam_date"],
    Section: ExamSection,
  },
  {
    title: "How you'll learn",
    description: "You can change all of this later in Profile.",
    fields: ["display_name", "explanation_language", "daily_goal_minutes"],
    Section: PreferencesSection,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { signOut } = useAuth();
  const save = useSaveProfile();
  const scroll = useRef<ScrollViewInstance>(null);
  const [initial] = useState<ProfileValues>(() => {
    const route = takePendingRoute() ?? "";
    return { ...emptyProfile, route, target_level: suggestedTarget(route) };
  });
  const form = useProfileForm(initial);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  useEffect(() => {
    track("onboarding_step_viewed", { step: STEP_KEYS[step]! });
  }, [step]);

  function go(next: number) {
    setStep(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function next() {
    if (!form.validate(current.fields)) return;
    track("onboarding_step_completed", { step: STEP_KEYS[step]! });
    if (!last) return go(step + 1);
    setError(null);
    try {
      await save.mutateAsync(toProfileInput(form.values));
      toast("Profile saved");
      router.replace("/");
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center justify-between px-5 py-2">
        <Text variant="muted" accessibilityLiveRegion="polite">
          Step {step + 1} of {STEPS.length}
        </Text>
        <Button label="Sign out" variant="ghost" size="sm" onPress={() => void signOut()} />
      </View>
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Setup progress"
        accessibilityValue={{ min: 0, max: STEPS.length, now: step + 1 }}
        className="mx-5 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <View
          className="h-full rounded-full bg-primary"
          style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
        />
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 20, gap: 24, paddingBottom: 24 }}
      >
        <View className="gap-2">
          <Text variant="title">{current.title}</Text>
          <Text variant="muted" className="text-base">
            {current.description}
          </Text>
        </View>
        {error && <FormAlert message={error} />}
        <current.Section form={form} />
      </ScrollView>
      <View
        className="flex-row gap-3 border-t border-border bg-background px-5 pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        {step > 0 && <Button label="Back" variant="ghost" onPress={() => go(step - 1)} />}
        <Button
          label={last ? "Save and start" : "Continue"}
          onPress={() => void next()}
          loading={save.isPending}
          className="flex-1"
        />
      </View>
    </View>
  );
}
