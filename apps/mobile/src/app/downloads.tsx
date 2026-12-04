import { formatBytes } from "@deutschai/domain";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { errorMessage } from "@/components/ui/states";
import { Text } from "@/components/ui/text";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth";
import {
  downloadChapter,
  downloadedChapters,
  isOutdated,
  removeChapter,
} from "@/lib/offline/downloads";
import { recent } from "@/lib/offline/outbox";
import { useSync } from "@/lib/offline/sync";

const OUTCOME: Record<string, string> = {
  pending: "waiting to upload",
  applied: "uploaded",
  skipped: "already done on another device",
  rejected: "not accepted",
};

/** Downloaded chapters and the learning done offline (PRD PLT-FR-05). */
export default function DownloadsScreen() {
  const toast = useToast();
  const { session } = useAuth();
  const userId = session?.user.id ?? "";
  const sync = useSync();
  const [chapters, setChapters] = useState(() => downloadedChapters(userId));
  const [checking, setChecking] = useState(false);
  const [outdated, setOutdated] = useState<Set<string>>(new Set());
  const events = recent(userId, 10);
  const total = chapters.reduce((sum, c) => sum + c.sizeBytes, 0);

  async function checkUpdates() {
    setChecking(true);
    const old = new Set<string>();
    for (const c of chapters) if ((await isOutdated(c)) === true) old.add(c.moduleId);
    setOutdated(old);
    setChecking(false);
    toast(old.size ? `${old.size} chapters have changes` : "Everything is up to date", "success");
  }

  return (
    <Screen>
      <Text variant="muted">
        Downloaded chapters work without a connection: lessons, recordings and practice. Your
        answers upload when you&apos;re online again, and DeutschAI scores them then.
      </Text>
      <Card className="gap-2">
        <Text variant="subheading">
          {sync.online === false ? "Offline" : "Online"}
          {sync.pendingCount ? ` · ${sync.pendingCount} waiting to upload` : ""}
        </Text>
        {sync.lastSyncedAt && (
          <Text variant="muted">Last upload {sync.lastSyncedAt.toLocaleTimeString()}</Text>
        )}
        {sync.lastError && sync.pendingCount > 0 && (
          <Text variant="muted">
            Couldn&apos;t upload yet: {sync.lastError}. Trying again soon.
          </Text>
        )}
        {sync.pendingCount > 0 && sync.online !== false && (
          <Button
            label="Upload now"
            variant="outline"
            loading={sync.syncing}
            onPress={() => void sync.syncNow()}
          />
        )}
      </Card>
      {chapters.length === 0 ? (
        <Text variant="body">
          Nothing downloaded yet. Open a course and use &quot;Download for offline&quot; under a
          chapter.
        </Text>
      ) : (
        <View className="gap-3">
          <Text variant="heading" className="text-lg">
            On this phone ({formatBytes(total)})
          </Text>
          <List>
            {chapters.map((c, i) => (
              <ListRow
                key={c.moduleId}
                first={i === 0}
                title={c.title}
                description={`${c.courseTitle} · ${formatBytes(c.sizeBytes)}${outdated.has(c.moduleId) ? " · has changes" : ""}`}
              />
            ))}
          </List>
          <Button
            label="Check for changes"
            variant="outline"
            loading={checking}
            disabled={sync.online === false}
            onPress={() => void checkUpdates()}
          />
          {chapters
            .filter((c) => outdated.has(c.moduleId))
            .map((c) => (
              <Button
                key={`u-${c.moduleId}`}
                label={`Update ${c.title}`}
                onPress={async () => {
                  try {
                    await downloadChapter(userId, c.moduleId);
                    setChapters(downloadedChapters(userId));
                    setOutdated((s) => new Set([...s].filter((x) => x !== c.moduleId)));
                  } catch (e) {
                    toast(errorMessage(e), "error");
                  }
                }}
              />
            ))}
          {chapters.map((c) => (
            <Button
              key={`r-${c.moduleId}`}
              label={`Remove ${c.title}`}
              variant="ghost"
              onPress={() => {
                removeChapter(userId, c.moduleId);
                setChapters(downloadedChapters(userId));
              }}
            />
          ))}
        </View>
      )}
      {events.length > 0 && (
        <View className="gap-3">
          <Text variant="heading" className="text-lg">
            Done offline
          </Text>
          <List>
            {events.map((e, i) => (
              <ListRow
                key={e.id}
                first={i === 0}
                title={
                  e.type === "exercise.submitted"
                    ? "Practice answers"
                    : e.type === "lesson.completed"
                      ? "Lesson completed"
                      : "Word reviewed"
                }
                description={`${new Date(e.occurred_at).toLocaleString()} · ${OUTCOME[e.status] ?? e.status}`}
              />
            ))}
          </List>
        </View>
      )}
    </Screen>
  );
}
