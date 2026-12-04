import { useRouter } from "expo-router";
import { View } from "react-native";

import { List, ListRow } from "@/components/ui/list";
import { Screen } from "@/components/ui/screen";
import { Text } from "@/components/ui/text";
import { useOffline } from "@/lib/offline/sync";
import { useReviewStats } from "@/lib/queries";

/** Everything to practise: reviews, the tutor, speaking, writing, mistakes and adaptive practice. */
export default function PracticeScreen() {
  const router = useRouter();
  const stats = useReviewStats();
  const offline = useOffline();
  const due = stats.data?.due_now;
  const needsConnection = offline ? "Needs a connection" : undefined;
  return (
    <Screen edgeTop>
      <Text variant="title">Practice</Text>
      <List>
        <ListRow
          first
          title="Review words"
          description={
            due === undefined
              ? "Flashcards and der, die, das"
              : due === 0
                ? "Nothing due right now"
                : `${due} ${due === 1 ? "card" : "cards"} due now`
          }
          onPress={() => router.push("/review")}
        />
        <ListRow
          title="Practice session"
          description={needsConnection ?? "Eight questions chosen for you"}
          onPress={() => router.push("/practice-session")}
        />
        <ListRow
          title="Mistakes"
          description="Go over what went wrong"
          onPress={() => router.push("/mistakes")}
        />
      </List>
      <View className="gap-3">
        <Text variant="heading" className="text-lg">
          With AI feedback
        </Text>
        <List>
          <ListRow
            first
            title="AI tutor"
            description={needsConnection ?? "Corrections, grammar, translation, role plays"}
            onPress={() => router.push("/tutor")}
          />
          <ListRow
            title="Speaking"
            description={needsConnection ?? "Pronunciation and spoken answers"}
            onPress={() => router.push("/speaking")}
          />
          <ListRow
            title="Writing"
            description={needsConnection ?? "Texts scored on exam-style rubrics"}
            onPress={() => router.push("/writing")}
          />
        </List>
      </View>
    </Screen>
  );
}
