import { fromProfile, toProfileInput } from "@deutschai/domain";
import { useRouter } from "expo-router";
import { View } from "react-native";

import {
  ExamSection,
  LevelSection,
  PreferencesSection,
  RouteSection,
} from "@/components/profile/profile-sections";
import { useProfileForm } from "@/components/profile/use-profile-form";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { useMe, useSaveProfile, type Schemas } from "@/lib/queries";

export default function EditProfileScreen() {
  const profile = useMe().data?.profile;
  if (!profile) return null;
  return <EditProfileForm profile={profile} />;
}

function EditProfileForm({ profile }: { profile: Schemas["ProfileOut"] }) {
  const router = useRouter();
  const toast = useToast();
  const save = useSaveProfile();
  const form = useProfileForm(fromProfile(profile));

  async function submit() {
    if (!form.validate()) return toast("Check the highlighted fields", "error");
    try {
      await save.mutateAsync(toProfileInput(form.values, profile));
      toast("Changes saved");
      router.back();
    } catch (e) {
      toast(errorMessage(e), "error");
    }
  }

  return (
    <Screen>
      <Text variant="muted">Changing your route doesn&apos;t delete any progress.</Text>
      <RouteSection form={form} />
      <View className="h-px bg-border" />
      <LevelSection form={form} />
      <View className="h-px bg-border" />
      <ExamSection form={form} />
      <View className="h-px bg-border" />
      <PreferencesSection form={form} />
      <Button
        label="Save changes"
        onPress={() => void submit()}
        loading={save.isPending}
        disabled={!form.dirty}
      />
    </Screen>
  );
}
