import { useState } from "react";
import { View } from "react-native";

import { FormAlert } from "@/components/auth/form-alert";
import { Button } from "@/components/ui/button";
import { Screen } from "@/components/ui/screen";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useAuth } from "@/lib/auth";
import { useRedeemInvite } from "@/lib/beta";

/** Closed beta (docs/LAUNCH.md): the code from the learner's invitation, before onboarding. */
export default function InviteScreen() {
  const { signOut } = useAuth();
  const redeem = useRedeemInvite();
  const [code, setCode] = useState("");
  return (
    <Screen edgeTop>
      <View className="gap-3">
        <Text variant="title" accessibilityRole="header">
          Enter your invite code
        </Text>
        <Text variant="body">
          DeutschAI is in a closed beta. Your code is in the invitation you received, for example
          ABCD-EFGH-JKMN.
        </Text>
      </View>
      {redeem.error && <FormAlert message={errorMessage(redeem.error)} />}
      <TextField
        label="Invite code"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        maxLength={40}
        returnKeyType="go"
        onSubmitEditing={() => code.trim() && redeem.mutate(code.trim())}
      />
      <Button
        label="Continue"
        onPress={() => redeem.mutate(code.trim())}
        disabled={!code.trim()}
        loading={redeem.isPending}
      />
      <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
