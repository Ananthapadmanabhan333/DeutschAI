/**
 * Quiz answers on the client: whether an answer is complete, how to show one, and what to send.
 * The server does all scoring; these helpers only shape the learner's input.
 */

/** The part of a public question these helpers need. */
export interface QuizQuestion {
  type: string;
  payload: Record<string, unknown>;
}

/** The learner's answer while they build it. Word order also keeps the token positions used. */
export type QuizResponse = Record<string, unknown>;

export interface QuizOption {
  id: string;
  text: string;
}

/** The marker for a gap in gap-fill text. */
export const GAP = "___";

export function questionOptions(question: QuizQuestion): QuizOption[] {
  return (question.payload.options as QuizOption[] | undefined) ?? [];
}

export function questionTokens(question: QuizQuestion): string[] {
  return (question.payload.tokens as string[] | undefined) ?? [];
}

/** The gap-fill text split around its gaps: n gaps give n + 1 parts. */
export function gapParts(question: QuizQuestion): string[] {
  return String(question.payload.text ?? "").split(GAP);
}

/** Whether the learner has given enough of an answer to check it. */
export function isAnswered(question: QuizQuestion, response: QuizResponse | null): boolean {
  if (!response) return false;
  switch (question.type) {
    case "single_choice":
      return typeof response.option_id === "string";
    case "multiple_choice":
      return Array.isArray(response.option_ids) && response.option_ids.length > 0;
    case "gap_fill":
      return (
        Array.isArray(response.gaps) &&
        response.gaps.length === gapParts(question).length - 1 &&
        (response.gaps as string[]).every((g) => g.trim().length > 0)
      );
    case "word_order":
      return (
        Array.isArray(response.order) && response.order.length === questionTokens(question).length
      );
    default:
      return typeof response.text === "string" && response.text.trim().length > 0;
  }
}

/** Readable text for an answer: the learner's, or the correct one the server sends back. */
export function describeAnswer(
  question: QuizQuestion,
  value: QuizResponse | null | undefined,
): string {
  if (!value) return "";
  const options = questionOptions(question);
  const text = (id: unknown) => options.find((o) => o.id === id)?.text ?? String(id);
  switch (question.type) {
    case "single_choice":
      return text(value.option_id ?? value.correct_option_id);
    case "multiple_choice":
      return (((value.option_ids ?? value.correct_option_ids) as string[] | undefined) ?? [])
        .map(text)
        .join(", ");
    case "gap_fill": {
      const gaps =
        (value.gaps as string[] | undefined) ??
        ((value.accepted as string[][] | undefined) ?? []).map((accepted) => accepted[0] ?? "");
      let index = 0;
      return String(question.payload.text ?? "").replaceAll(GAP, () => gaps[index++] ?? GAP);
    }
    case "word_order":
      return (
        (value.order as string[] | undefined) ??
        (value.accepted_orders as string[][] | undefined)?.[0] ??
        []
      ).join(" ");
    case "dictation":
      return String(value.text ?? (value.accepted as string[] | undefined)?.[0] ?? "");
    default:
      return String(value.text ?? "");
  }
}

/** Adds a word-order token, by its position in the bank, to the sentence. */
export function addToken(
  question: QuizQuestion,
  value: QuizResponse | null,
  position: number,
): QuizResponse {
  const positions = [...((value?.positions as number[] | undefined) ?? []), position];
  return { order: positions.map((p) => questionTokens(question)[p]!), positions };
}

/** Removes the word at a place in the learner's sentence. */
export function removeToken(
  question: QuizQuestion,
  value: QuizResponse | null,
  index: number,
): QuizResponse {
  const positions = ((value?.positions as number[] | undefined) ?? []).filter(
    (_, i) => i !== index,
  );
  return { order: positions.map((p) => questionTokens(question)[p]!), positions };
}

/** The response as the API expects it, without client-only fields. */
export function toApiResponse(question: QuizQuestion, value: QuizResponse): QuizResponse {
  if (question.type === "word_order") return { order: value.order };
  if (question.type === "gap_fill")
    return { gaps: ((value.gaps as string[] | undefined) ?? []).map((g) => g.trim()) };
  return value;
}

/** How a learner rates a meaning card, in the order shown. Keys 1 to 4 pick them. */
export const reviewRatings = [
  { value: "again", label: "Again", hint: "I forgot" },
  { value: "hard", label: "Hard", hint: "With effort" },
  { value: "good", label: "Good", hint: "I knew it" },
  { value: "easy", label: "Easy", hint: "Instantly" },
] as const;

export type ReviewRating = (typeof reviewRatings)[number]["value"];

export const articles = ["der", "die", "das"] as const;
export type GermanArticle = (typeof articles)[number];
