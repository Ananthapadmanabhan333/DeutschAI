import { EventParser } from "@deutschai/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { fetch as expoFetch } from "expo/fetch";
import { Stack, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { ReportButton } from "@/components/report-button";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { Screen } from "@/components/ui/screen";
import { ErrorView, LoadingView } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { config } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import { useConversationMessages, type TutorMessage } from "@/lib/queries";
import { cn } from "@/lib/utils";

/**
 * A role play with the tutor: the reply streams in as it is written (server-sent events read
 * with Expo's streaming fetch), then the learner's message gets its correction.
 */
export default function RolePlayScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title?: string }>();
  const messages = useConversationMessages(id);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const sending = useRef(false);

  function append(message: TutorMessage) {
    queryClient.setQueryData<{ items: TutorMessage[] }>(["tutor", "messages", id], (old) =>
      old?.items.some((m) => m.id === message.id)
        ? old
        : { ...old, items: [...(old?.items ?? []), message] },
    );
  }

  async function send() {
    const text = draft.trim();
    if (!text || sending.current) return;
    sending.current = true;
    setProblem(null);
    setStreaming("");
    setDraft("");
    try {
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      const response = await expoFetch(`${config.apiUrl}/v1/ai/conversations/${id}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ text }),
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { title?: string } | null;
        throw new Error(body?.title ?? "The tutor isn't available right now.");
      }
      const parser = new EventParser();
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let reply = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const event of parser.push(decoder.decode(value, { stream: true }))) {
          const data = event.data as Record<string, unknown>;
          if (event.event === "message" || event.event === "reply" || event.event === "feedback")
            append(data as unknown as TutorMessage);
          if (event.event === "delta") {
            reply += String(data.text ?? "");
            setStreaming(reply);
          }
          if (event.event === "reply") setStreaming(null);
          if (event.event === "error") setProblem(String(data.title ?? "The reply stopped."));
        }
      }
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "The tutor isn't available right now.");
      setDraft(text);
    } finally {
      setStreaming(null);
      sending.current = false;
    }
  }

  if (messages.isPending)
    return <LoadingView label="Loading the conversation" className="flex-1 bg-background" />;
  if (messages.isError)
    return (
      <Screen>
        <ErrorView error={messages.error} onRetry={() => void messages.refetch()} />
      </Screen>
    );
  return (
    <Screen>
      <FeaturePaused feature="tutor" />
      <Stack.Screen options={{ title: title ?? "Role play" }} />
      <Text variant="caption">The tutor is an AI. Its replies can contain mistakes.</Text>
      {messages.data.items.map((m) =>
        m.kind === "correction" && m.correction ? (
          <Card key={m.id} className="gap-1 bg-secondary/50">
            <Text variant="label">
              {m.correction.is_correct ? "Well said." : `Better: ${m.correction.corrected}`}
            </Text>
            {m.correction.errors.slice(0, 3).map((e, i) => (
              <Text key={i} variant="muted">
                {e.wrong} → {e.right}
              </Text>
            ))}
            <ReportButton feature="tutor" sourceId={m.id} />
          </Card>
        ) : (
          <View
            key={m.id}
            className={cn(
              "max-w-[85%] rounded-lg px-4 py-3",
              m.role === "user" ? "self-end bg-primary" : "self-start bg-card border border-border",
            )}
          >
            <Text
              variant="body"
              accessibilityLanguage="de-DE"
              className={m.role === "user" ? "text-primary-foreground" : undefined}
            >
              {m.content}
            </Text>
            {m.role === "assistant" && <ReportButton feature="tutor" sourceId={m.id} />}
          </View>
        ),
      )}
      {streaming !== null && (
        <View className="max-w-[85%] self-start rounded-lg border border-border bg-card px-4 py-3">
          <Text variant="body" accessibilityLiveRegion="polite">
            {streaming || "…"}
          </Text>
        </View>
      )}
      {problem && (
        <Text variant="body" accessibilityRole="alert" className="text-destructive">
          {problem}
        </Text>
      )}
      <TextField label="Your message" value={draft} onChangeText={setDraft} multiline />
      <Button
        label="Send"
        disabled={!draft.trim() || streaming !== null}
        onPress={() => void send()}
      />
    </Screen>
  );
}
