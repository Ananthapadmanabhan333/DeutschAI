import { Text as Span, View } from "react-native";

import { Text } from "@/components/ui/text";
import type { Word } from "@/lib/queries";
import { cn } from "@/lib/utils";

/** One word in a list: article and lemma, plural, meaning and an example. */
export function WordRow({ word, first }: { word: Word; first?: boolean }) {
  const german = word.article ? `${word.article} ${word.lemma}` : word.lemma;
  return (
    <View
      accessible
      accessibilityLabel={[
        german,
        word.plural ? `plural die ${word.plural}` : null,
        word.translations.en,
      ]
        .filter(Boolean)
        .join(", ")}
      className={cn("gap-0.5 px-4 py-3", !first && "border-t border-border")}
    >
      <View className="flex-row items-baseline justify-between gap-3">
        <Text variant="subheading" className="flex-1">
          {word.article && <Span className="text-muted-foreground">{word.article} </Span>}
          {word.lemma}
        </Text>
        <Text variant="caption">{word.part_of_speech}</Text>
      </View>
      {word.plural && <Text variant="caption">Plural: die {word.plural}</Text>}
      <Text variant="body">{word.translations.en}</Text>
      {word.example_de && (
        <Text variant="muted" className="italic">
          {word.example_de}
        </Text>
      )}
    </View>
  );
}
