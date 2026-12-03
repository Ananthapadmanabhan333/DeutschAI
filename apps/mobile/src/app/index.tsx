import { getReadiness, type Readiness } from "@deutschai/api-client";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/lib/api";
import { config } from "@/lib/config";
import { logger } from "@/lib/logger";

const LABELS: Record<Readiness["state"], string> = {
  ok: "API ready",
  degraded: "API running, but a dependency is unavailable",
  unreachable: "API unreachable",
};

/**
 * Developer status screen. Learner features are not built yet; this screen shows whether the
 * app is configured and can reach the DeutschAI API.
 */
export default function StatusScreen() {
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    void getReadiness(api).then((result) => {
      if (cancelled) return;
      if (result.state !== "ok") logger.warn("api.not_ready", { ...result });
      setReadiness(result);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>DeutschAI</Text>
      <Text style={styles.body}>
        German exam preparation for adults moving to Germany. This app is in early development: no
        learning features are available yet.
      </Text>

      <View style={styles.card}>
        <Text style={styles.heading}>Configuration</Text>
        {config.problems.length === 0 ? (
          <Text>All required settings are present.</Text>
        ) : (
          config.problems.map((problem) => <Text key={problem}>• {problem}</Text>)
        )}
        <Text>{`Supabase sessions: ${config.supabase ? "configured" : "not configured"}`}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>System status</Text>
        {!api ? (
          <Text>Set EXPO_PUBLIC_API_URL to check the API.</Text>
        ) : readiness === null ? (
          <Text>Checking the API…</Text>
        ) : (
          <View testID="api-status">
            <Text>{LABELS[readiness.state]}</Text>
            {Object.entries(readiness.checks).map(([name, state]) => (
              <Text key={name}>{`${name}: ${state}`}</Text>
            ))}
          </View>
        )}
        {api && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setReadiness(null);
              setAttempt((n) => n + 1);
            }}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Check again</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16 },
  title: { fontSize: 28, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 22 },
  card: { borderWidth: 1, borderColor: "#e2e8f0", borderRadius: 8, padding: 16, gap: 6 },
  heading: { fontSize: 18, fontWeight: "600" },
  button: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: "#1e3a8a",
  },
  buttonText: { color: "white", fontWeight: "600" },
});
