import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from "expo-audio";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Linking, View } from "react-native";

import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Text } from "./ui/text";

type MicState = "checking" | "ask" | "granted" | "blocked";

/**
 * The microphone permission flow (PRD PLT-FR-09): a plain explanation before the system
 * prompt, and a way back if it was refused (the system won't ask again, so we open settings).
 */
export function MicPermission({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MicState>("checking");

  const check = useCallback(() => {
    void getRecordingPermissionsAsync().then((p) =>
      setState(p.granted ? "granted" : p.canAskAgain ? "ask" : "blocked"),
    );
  }, []);

  useEffect(() => {
    let live = true;
    void getRecordingPermissionsAsync().then((p) => {
      if (live) setState(p.granted ? "granted" : p.canAskAgain ? "ask" : "blocked");
    });
    return () => {
      live = false;
    };
  }, []);

  if (state === "granted") return <>{children}</>;
  if (state === "checking") return null;
  return (
    <Card className="gap-3">
      <Text variant="subheading">Microphone</Text>
      <Text variant="body">
        To check your pronunciation and spoken answers, DeutschAI records your voice, only from when
        you press Record until you stop. You can turn the microphone off again at any time.
      </Text>
      {state === "ask" ? (
        <Button
          label="Allow the microphone"
          onPress={async () => {
            const p = await requestRecordingPermissionsAsync();
            setState(p.granted ? "granted" : p.canAskAgain ? "ask" : "blocked");
          }}
        />
      ) : (
        <View className="gap-2">
          <Text variant="muted">
            The microphone is turned off for DeutschAI. Turn it on in your phone&apos;s settings,
            then come back.
          </Text>
          <Button
            label="Open settings"
            variant="outline"
            onPress={() => void Linking.openSettings()}
          />
          <Button label="I've turned it on" variant="ghost" onPress={check} />
        </View>
      )}
    </Card>
  );
}
