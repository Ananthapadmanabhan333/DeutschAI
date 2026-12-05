import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { ReportButton } from "@/components/report-button";
import { FeaturePaused } from "@/components/feature-paused";
import { Card } from "@/components/ui/card";
import { FilterChip } from "@/components/ui/filter-chip";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import {
  correctText,
  explainGrammar,
  startConversation,
  translate,
  useScenarios,
  type ToolResult,
} from "@/lib/queries";

type Tool = "correct" | "grammar" | "translate";
const TOOLS: { value: Tool; label: string; field: string; placeholder: string }[] = [
  {
    value: "correct",
    label: "Correct",
    field: "Your German",
    placeholder: "Ich habe gestern ins Kino gegangen.",
  },
  {
    value: "grammar",
    label: "Grammar",
    field: "Your question",
    placeholder: "When do I use the dative?",
  },
  {
    value: "translate",
    label: "Translate",
    field: "Text to translate",
    placeholder: "I would like a coffee, please.",
  },
];

/** The AI tutor (phase 7 on mobile): corrections, grammar, translation and role plays. Every
 * answer is AI-generated and says so. */
export default function TutorScreen() {
  const router = useRouter();
  const toast = useToast();
  const scenarios = useScenarios();
  const [tool, setTool] = useState<Tool>("correct");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ToolResult | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const spec = TOOLS.find((t) => t.value === tool)!;

  async function run() {
    setBusy(true);
    setResult(null);
    try {
      setResult(
        tool === "correct"
          ? await correctText(text)
          : tool === "grammar"
            ? await explainGrammar(text)
            : await translate(
                text,
                /[äöüßÄÖÜ]|\b(ich|der|die|das|und|ist)\b/i.test(text) ? "from_german" : "to_german",
              ),
      );
    } catch (e) {
      toast(errorMessage(e), "error");
    } finally {
      setBusy(false);
    }
  }

  const correction = result?.answer.correction;
  return (
    <Screen>
      <FeaturePaused feature="tutor" />
      <View className="flex-row gap-2">
        {TOOLS.map((t) => (
          <FilterChip
            key={t.value}
            label={t.label}
            active={tool === t.value}
            onPress={() => {
              setTool(t.value);
              setResult(null);
            }}
          />
        ))}
      </View>
      <TextField
        label={spec.field}
        value={text}
        onChangeText={setText}
        multiline
        placeholder={spec.placeholder}
        className="min-h-24"
        textAlignVertical="top"
      />
      <Button
        label="Ask the tutor"
        loading={busy}
        disabled={!text.trim()}
        onPress={() => void run()}
      />
      {result && (
        <Card className="gap-3" accessibilityLiveRegion="polite">
          {correction ? (
            <>
              <Text variant="subheading">
                {correction.is_correct ? "This is correct." : "A corrected version"}
              </Text>
              {!correction.is_correct && (
                <Text variant="body" accessibilityLanguage="de-DE" className="font-semibold">
                  {correction.corrected}
                </Text>
              )}
              {correction.errors.map((e, i) => (
                <Text key={i} variant="body">
                  {e.wrong} → {e.right}: {e.explanation}
                </Text>
              ))}
            </>
          ) : (
            <Text variant="body" className="leading-6">
              {result.answer.content}
            </Text>
          )}
          <Text variant="caption">Written by AI. It can make mistakes.</Text>
          <ReportButton key={result.answer.id} feature="tutor" sourceId={result.answer.id} />
        </Card>
      )}
      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          Role plays
        </Text>
        <List>
          {(scenarios.data ?? []).map((s, i) => (
            <ListRow
              key={s.code}
              first={i === 0}
              leading={s.min_level}
              title={s.title}
              description={starting === s.code ? "Starting…" : s.summary}
              onPress={async () => {
                setStarting(s.code);
                try {
                  const c = await startConversation(s.code);
                  router.push({ pathname: "/tutor/[id]", params: { id: c.id, title: s.title } });
                } catch (e) {
                  toast(errorMessage(e), "error");
                } finally {
                  setStarting(null);
                }
              }}
            />
          ))}
        </List>
      </View>
    </Screen>
  );
}
