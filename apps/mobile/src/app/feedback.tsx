import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { Screen } from "@/components/ui/screen";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { FEEDBACK_KINDS, type FeedbackKind, useSendFeedback } from "@/lib/beta";

/** "Send feedback" during the beta (docs/LAUNCH.md): what's broken, confusing or missing. */
export default function FeedbackScreen() {
  const router = useRouter();
  const toast = useToast();
  const send = useSendFeedback();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [message, setMessage] = useState("");
  const ready = kind !== null && message.trim().length >= 3;
  return (
    <Screen>
      <Text variant="body">
        Tell us what&apos;s broken, confusing or missing. The team reads every message. Please
        don&apos;t include passwords or payment details.
      </Text>
      {send.error && <FormAlert message={errorMessage(send.error)} />}
      <View className="gap-3">
        <Text variant="label">What is it about?</Text>
        <ChoiceGroup label="What is it about?">
          {FEEDBACK_KINDS.map((k) => (
            <ChoiceItem
              key={k.value}
              title={k.label}
              selected={kind === k.value}
              onSelect={() => setKind(k.value)}
            />
          ))}
        </ChoiceGroup>
      </View>
      <TextField
        label="Your message"
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        className="min-h-28 py-3"
        textAlignVertical="top"
      />
      <Button
        label="Send feedback"
        disabled={!ready}
        loading={send.isPending}
        onPress={() =>
          kind &&
          send.mutate(
            { kind, message: message.trim(), page: "/profile" },
            {
              onSuccess: () => {
                toast("Thanks, your feedback is with the team", "success");
                router.back();
              },
            },
          )
        }
      />
    </Screen>
  );
}
