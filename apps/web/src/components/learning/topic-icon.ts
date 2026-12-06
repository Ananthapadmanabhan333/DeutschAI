import {
  BookOpenIcon,
  BoxesIcon,
  CircleHelpIcon,
  LayersIcon,
  ListOrderedIcon,
  PaletteIcon,
  PenLineIcon,
  SpellCheckIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react";

/**
 * An icon for a grammar topic, chosen from words in its slug. Topics have no category in the
 * API, so this is only a visual cue; the title always says what the topic is.
 */
const RULES: [RegExp, LucideIcon][] = [
  [/article|gender|kein/, BookOpenIcon],
  [/case|accusative|dative|genitive|nominative|preposition/, BoxesIcon],
  [/adjective/, PaletteIcon],
  [/pronoun|possessive/, UserRoundIcon],
  [/plural/, LayersIcon],
  [/question/, CircleHelpIcon],
  [/order|position|clause|conjunction/, ListOrderedIcon],
  [/verb|tense|perfect|past|present|modal|haben|sein|imperative|separable/, PenLineIcon],
];

export function topicIcon(slug: string): LucideIcon {
  return RULES.find(([pattern]) => pattern.test(slug))?.[1] ?? SpellCheckIcon;
}
