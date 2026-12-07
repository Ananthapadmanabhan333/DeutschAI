"use client";

import type { components } from "@deutschai/api-client";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";

import { browserApi, browserFetchJson, unwrap } from "./client";

export type Schemas = components["schemas"];
export type Me = Schemas["MeOut"];
export type Profile = Schemas["ProfileOut"];
export type ProfileInput = Schemas["ProfileIn"];
export type CefrLevel = Schemas["CefrLevel"];
export type Mistake = Schemas["MistakeOut"];
export type MistakeCategory = Schemas["ErrorCategory"];
export type Notification = Schemas["NotificationOut"];
export type CourseSummary = Schemas["CourseSummary"];

export const keys = {
  me: ["me"] as const,
  courses: (level?: CefrLevel) => ["courses", level ?? "all"] as const,
  course: (id: string) => ["course", id] as const,
  progress: ["progress"] as const,
  mistakes: (filters: { category?: MistakeCategory; unresolved?: boolean }) =>
    ["mistakes", filters] as const,
  mistakeSummary: ["mistakes", "summary"] as const,
  notifications: (unread?: boolean) => ["notifications", unread ? "unread" : "all"] as const,
  unreadCount: ["notifications", "unread-count"] as const,
};

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => unwrap(browserApi().GET("/v1/me")),
    staleTime: 60_000,
  });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ProfileInput) => unwrap(browserApi().PUT("/v1/me/profile", { body })),
    onSuccess: (profile) => {
      queryClient.setQueryData<Me>(keys.me, (me) => (me ? { ...me, profile } : me));
    },
  });
}

export function useCourses(level?: CefrLevel, limit = 20) {
  return useQuery({
    queryKey: [...keys.courses(level), limit],
    queryFn: () => unwrap(browserApi().GET("/v1/courses", { params: { query: { level, limit } } })),
  });
}

export function useCourse(id: string, enabled: boolean) {
  return useQuery({
    queryKey: keys.course(id),
    queryFn: () =>
      unwrap(browserApi().GET("/v1/courses/{course_id}", { params: { path: { course_id: id } } })),
    enabled,
  });
}

export function useLessonProgress() {
  return useQuery({
    queryKey: keys.progress,
    queryFn: () =>
      unwrap(browserApi().GET("/v1/progress/lessons", { params: { query: { limit: 100 } } })),
  });
}

export function useMistakeSummary() {
  return useQuery({
    queryKey: keys.mistakeSummary,
    queryFn: () => unwrap(browserApi().GET("/v1/mistakes/summary")),
  });
}

export function useMistakes(filters: { category?: MistakeCategory; unresolved?: boolean }) {
  return useInfiniteQuery({
    queryKey: keys.mistakes(filters),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        browserApi().GET("/v1/mistakes", {
          params: { query: { ...filters, cursor: pageParam, limit: 20 } },
        }),
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

export function useResolveMistake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().POST("/v1/mistakes/{mistake_id}/resolve", {
          params: { path: { mistake_id: id } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mistakes"] }),
  });
}

export function useNotifications(unread: boolean) {
  return useInfiniteQuery({
    queryKey: keys.notifications(unread),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        browserApi().GET("/v1/notifications", {
          params: { query: { unread: unread || undefined, cursor: pageParam, limit: 20 } },
        }),
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

/** Unread notifications for the header bell (first page is enough to show "20+"). */
export function useUnreadNotifications() {
  return useQuery({
    queryKey: keys.unreadCount,
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/notifications", { params: { query: { unread: true, limit: 20 } } }),
      ),
    refetchInterval: 60_000,
  });
}

function refreshNotifications(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: ["notifications"] });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().POST("/v1/notifications/{notification_id}/read", {
          params: { path: { notification_id: id } },
        }),
      ),
    onSuccess: () => refreshNotifications(queryClient),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(browserApi().POST("/v1/notifications/read-all")),
    onSuccess: () => refreshNotifications(queryClient),
  });
}

// --- learning engine ------------------------------------------------------------------------

export type Lesson = Schemas["LessonDetail"];
export type ExercisePublic = Schemas["ExercisePublic"];
export type QuestionPublic = Schemas["QuestionPublic"];
export type Attempt = Schemas["AttemptOut"];
export type AnswerResult = Schemas["AnswerResult"];
export type Word = Schemas["VocabularyPublic"];
export type GrammarTopic = Schemas["GrammarTopicPublic"];
export type GrammarTopicDetail = Schemas["GrammarTopicDetail"];
export type Card = Schemas["CardOut"];
export type CardResult = Schemas["CardResult"];
export type Collection = Schemas["CollectionOut"];
export type CollectionDetail = Schemas["CollectionDetail"];
export type Progress = Schemas["ProgressOut"];

/** The browser's time zone, so "today" in stats and history matches the learner's day. */
export function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function useLesson(id: string, enabled = true) {
  return useQuery({
    queryKey: ["lesson", id],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/lessons/{lesson_id}", { params: { path: { lesson_id: id } } })),
    enabled: enabled && Boolean(id),
  });
}

export function useExercise(id: string) {
  return useQuery({
    queryKey: ["exercise", id],
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/exercises/{exercise_id}", { params: { path: { exercise_id: id } } }),
      ),
    staleTime: 5 * 60_000,
  });
}

/** Starts an attempt, or returns the unfinished one (so a learner can resume). */
export function startAttempt(exerciseId: string) {
  return unwrap(
    browserApi().POST("/v1/exercises/{exercise_id}/attempts", {
      params: { path: { exercise_id: exerciseId } },
      body: {},
    }),
  );
}

export function answerQuestion(
  attemptId: string,
  questionId: string,
  response: Record<string, unknown>,
) {
  return unwrap(
    browserApi().POST("/v1/attempts/{attempt_id}/answers", {
      params: { path: { attempt_id: attemptId } },
      body: { question_id: questionId, response },
    }),
  );
}

export function submitAttempt(attemptId: string) {
  return unwrap(
    browserApi().POST("/v1/attempts/{attempt_id}/submit", {
      params: { path: { attempt_id: attemptId } },
      body: { responses: [] },
    }),
  );
}

export function useCompleteLesson(lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      unwrap(
        browserApi().POST("/v1/lessons/{lesson_id}/complete", {
          params: { path: { lesson_id: lessonId } },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.progress });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
      void queryClient.invalidateQueries({ queryKey: ["history"] });
      void queryClient.invalidateQueries({ queryKey: ["motivation"] });
    },
  });
}

export function useGrammarTopics(level?: CefrLevel) {
  return useQuery({
    queryKey: ["grammar", level ?? "all"],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/grammar-topics", { params: { query: { level, limit: 100 } } })),
  });
}

export function useGrammarTopic(id: string) {
  return useQuery({
    queryKey: ["grammar-topic", id],
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/grammar-topics/{topic_id}", { params: { path: { topic_id: id } } }),
      ),
  });
}

export function useVocabulary(filters: {
  q?: string;
  level?: CefrLevel;
  part_of_speech?: Word["part_of_speech"];
}) {
  return useInfiniteQuery({
    queryKey: ["vocabulary", filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        browserApi().GET("/v1/vocabulary", {
          params: { query: { ...filters, cursor: pageParam, limit: 30 } },
        }),
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

// --- reviews (spaced repetition) ------------------------------------------------------------

export function useReviewStats() {
  return useQuery({
    queryKey: ["review", "stats"],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/review/stats", { params: { query: { tz: timeZone() } } })),
  });
}

export function useReviewQueue(kind?: Card["kind"]) {
  return useQuery({
    queryKey: ["review", "queue", kind ?? "all"],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/review/queue", { params: { query: { kind, limit: 50 } } })),
    refetchOnWindowFocus: false,
  });
}

export function answerCard(
  cardId: string,
  body: { rating?: Schemas["Rating"]; article?: Schemas["Article"] },
) {
  return unwrap(
    browserApi().POST("/v1/review/cards/{card_id}/answer", {
      params: { path: { card_id: cardId } },
      body,
    }),
  );
}

export function useCardsForWords(ids: string[]) {
  return useQuery({
    queryKey: ["review", "cards", ids],
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/review/cards", { params: { query: { vocabulary_item_id: ids } } }),
      ),
    enabled: ids.length > 0,
  });
}

export function useAddCards() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      unwrap(browserApi().POST("/v1/review/cards", { body: { vocabulary_item_ids: ids } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["review"] }),
  });
}

// --- collections ----------------------------------------------------------------------------

export function useCollections() {
  return useQuery({
    queryKey: ["collections"],
    queryFn: () => unwrap(browserApi().GET("/v1/collections")),
  });
}

export function useCollection(id: string | null) {
  return useQuery({
    queryKey: ["collections", id],
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/collections/{collection_id}", {
          params: { path: { collection_id: id! } },
        }),
      ),
    enabled: Boolean(id),
  });
}

function useCollectionMutation<T>(fn: (value: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["collections"] }),
  });
}

export function useCreateCollection() {
  return useCollectionMutation((name: string) =>
    unwrap(browserApi().POST("/v1/collections", { body: { name } })),
  );
}

export function useRenameCollection() {
  return useCollectionMutation(({ id, name }: { id: string; name: string }) =>
    unwrap(
      browserApi().PATCH("/v1/collections/{collection_id}", {
        params: { path: { collection_id: id } },
        body: { name },
      }),
    ),
  );
}

export function useDeleteCollection() {
  return useCollectionMutation((id: string) =>
    unwrap(
      browserApi().DELETE("/v1/collections/{collection_id}", {
        params: { path: { collection_id: id } },
      }),
    ),
  );
}

export function useAddToCollection() {
  return useCollectionMutation(({ id, wordIds }: { id: string; wordIds: string[] }) =>
    unwrap(
      browserApi().POST("/v1/collections/{collection_id}/words", {
        params: { path: { collection_id: id } },
        body: { vocabulary_item_ids: wordIds },
      }),
    ),
  );
}

export function useRemoveFromCollection() {
  return useCollectionMutation(({ id, wordId }: { id: string; wordId: string }) =>
    unwrap(
      browserApi().DELETE("/v1/collections/{collection_id}/words/{vocabulary_item_id}", {
        params: { path: { collection_id: id, vocabulary_item_id: wordId } },
      }),
    ),
  );
}

export function useHistory(days = 30) {
  return useQuery({
    queryKey: ["history", days],
    queryFn: () =>
      unwrap(browserApi().GET("/v1/history", { params: { query: { tz: timeZone(), days } } })),
  });
}

// --- AI tutor --------------------------------------------------------------------------------

export type Scenario = Schemas["ScenarioOut"];
export type Conversation = Schemas["ConversationOut"];
export type TutorMessage = Schemas["MessageOut"];
export type ToolResult = Schemas["ToolResultOut"];
export type TeachingContext = Schemas["TeachingContext"];
export type Correction = Schemas["Correction"];
export type TutorExercise = Schemas["ExerciseItem"];

export const tutorKeys = {
  scenarios: ["tutor", "scenarios"] as const,
  context: ["tutor", "context"] as const,
  conversations: ["tutor", "conversations"] as const,
  conversation: (id: string) => ["tutor", "conversation", id] as const,
  messages: (id: string) => ["tutor", "messages", id] as const,
};

export function useScenarios() {
  return useQuery({
    queryKey: tutorKeys.scenarios,
    queryFn: () => unwrap(browserApi().GET("/v1/ai/scenarios")),
    staleTime: 10 * 60_000,
  });
}

export function useTeachingContext() {
  return useQuery({
    queryKey: tutorKeys.context,
    queryFn: () => unwrap(browserApi().GET("/v1/ai/tutor/context")),
  });
}

export function useConversations() {
  return useInfiniteQuery({
    queryKey: tutorKeys.conversations,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        browserApi().GET("/v1/ai/conversations", {
          params: { query: { cursor: pageParam, limit: 20 } },
        }),
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

export function useConversation(id: string) {
  return useQuery({
    queryKey: tutorKeys.conversation(id),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/ai/conversations/{conversation_id}", {
          params: { path: { conversation_id: id } },
        }),
      ),
  });
}

/** Every message of a conversation, oldest first (conversations are short). */
export function useConversationMessages(id: string) {
  return useQuery({
    queryKey: tutorKeys.messages(id),
    queryFn: async () => {
      const all: TutorMessage[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 20; page++) {
        const result = await unwrap(
          browserApi().GET("/v1/ai/conversations/{conversation_id}/messages", {
            params: { path: { conversation_id: id }, query: { cursor, limit: 100 } },
          }),
        );
        all.push(...result.items);
        if (!result.next_cursor) break;
        cursor = result.next_cursor;
      }
      return all;
    },
  });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ConversationCreate"]) =>
      unwrap(browserApi().POST("/v1/ai/conversations", { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tutorKeys.conversations }),
  });
}

export function useDeleteConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().DELETE("/v1/ai/conversations/{conversation_id}", {
          params: { path: { conversation_id: id } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tutorKeys.conversations }),
  });
}

export type ToolName = "correct" | "grammar" | "translate" | "word" | "sentence" | "exercises";

export type ToolRequest =
  | { tool: "correct"; text: string }
  | { tool: "grammar"; question: string }
  | { tool: "translate"; text: string; direction: "to_german" | "from_german" }
  | { tool: "word"; word: string }
  | { tool: "sentence"; idea: string }
  | { tool: "exercises"; topic: string };

/** Runs one tutor tool; the request and the answer are stored in the conversation. */
export function runTool(request: ToolRequest, conversationId: string | null) {
  const api = browserApi();
  const conversation_id = conversationId ?? undefined;
  switch (request.tool) {
    case "correct":
      return unwrap(
        api.POST("/v1/ai/tutor/correct", { body: { text: request.text, conversation_id } }),
      );
    case "grammar":
      return unwrap(
        api.POST("/v1/ai/tutor/explain-grammar", {
          body: { question: request.question, conversation_id },
        }),
      );
    case "translate":
      return unwrap(
        api.POST("/v1/ai/tutor/translate", {
          body: { text: request.text, direction: request.direction, conversation_id },
        }),
      );
    case "word":
      return unwrap(
        api.POST("/v1/ai/tutor/explain-word", { body: { word: request.word, conversation_id } }),
      );
    case "sentence":
      return unwrap(
        api.POST("/v1/ai/tutor/build-sentence", { body: { idea: request.idea, conversation_id } }),
      );
    case "exercises":
      return unwrap(
        api.POST("/v1/ai/tutor/exercises", { body: { topic: request.topic, conversation_id } }),
      );
  }
}

// --- learner intelligence ------------------------------------------------------------------

export type LearnerInsights = Schemas["LearnerInsights"];
export type MasteryOut = Schemas["MasteryOut"];
export type Recommendation = Schemas["RecommendationOut"];
export type PracticeSession = Schemas["PracticeSessionOut"];
export type PracticeItem = Schemas["PracticeItemOut"];

export const insightKeys = {
  insights: ["insights"] as const,
  recommendations: ["insights", "recommendations"] as const,
  practice: (id: string) => ["practice", id] as const,
};

export function useInsights() {
  return useQuery({
    queryKey: insightKeys.insights,
    queryFn: () => unwrap(browserApi().GET("/v1/insights")),
  });
}

export function useRecommendations() {
  return useQuery({
    queryKey: insightKeys.recommendations,
    queryFn: () => unwrap(browserApi().GET("/v1/insights/recommendations")),
  });
}

export function startPractice(topicId?: string | null) {
  return unwrap(
    browserApi().POST("/v1/practice-sessions", { body: { topic_id: topicId ?? undefined } }),
  );
}

export function usePracticeSession(id: string | null) {
  return useQuery({
    queryKey: insightKeys.practice(id ?? "none"),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/practice-sessions/{session_id}", {
          params: { path: { session_id: id! } },
        }),
      ),
    enabled: id !== null,
  });
}

export function answerPractice(
  sessionId: string,
  itemId: string,
  response: Record<string, unknown>,
) {
  return unwrap(
    browserApi().POST("/v1/practice-sessions/{session_id}/items/{item_id}/answer", {
      params: { path: { session_id: sessionId, item_id: itemId } },
      body: { response },
    }),
  );
}

// --- writing -----------------------------------------------------------------------------------

export type WritingTask = Schemas["WritingTaskOut"];
export type Rubric = Schemas["RubricOut"];
export type WritingSubmission = Schemas["SubmissionOut"];
export type WritingSummary = Schemas["SubmissionSummary"];
export type FreeTextType = NonNullable<Schemas["SubmissionCreate"]["text_type"]>;

export const writingKeys = {
  tasks: ["writing", "tasks"] as const,
  rubric: (id: string, version: number) => ["writing", "rubric", id, version] as const,
  history: ["writing", "history"] as const,
  submission: (id: string) => ["writing", "submission", id] as const,
};

export function useWritingTasks() {
  return useQuery({
    queryKey: writingKeys.tasks,
    queryFn: () => unwrap(browserApi().GET("/v1/writing/tasks")),
    staleTime: 10 * 60_000,
  });
}

export function useRubric(id: string, version: number, enabled = true) {
  return useQuery({
    queryKey: writingKeys.rubric(id, version),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/writing/rubrics/{rubric_id}/{version}", {
          params: { path: { rubric_id: id, version } },
        }),
      ),
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useWritingHistory() {
  return useQuery({
    queryKey: writingKeys.history,
    queryFn: () =>
      unwrap(browserApi().GET("/v1/writing/submissions", { params: { query: { limit: 50 } } })),
  });
}

export function useWritingSubmission(id: string) {
  return useQuery({
    queryKey: writingKeys.submission(id),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/writing/submissions/{submission_id}", {
          params: { path: { submission_id: id } },
        }),
      ),
  });
}

export function submitWriting(body: Schemas["SubmissionCreate"]) {
  return unwrap(browserApi().POST("/v1/writing/submissions", { body }));
}

export function useDeleteSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().DELETE("/v1/writing/submissions/{submission_id}", {
          params: { path: { submission_id: id } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: writingKeys.history }),
  });
}

// --- speaking ----------------------------------------------------------------------------------

export type SpeechConsent = Schemas["ConsentOut"];
export type SentenceSet = Schemas["SentenceSetOut"];
export type SpeakingTask = Schemas["SpeakingTaskOut"];
export type SpeechAttempt = Schemas["SpeechAttemptOut"];
export type SpeechAttemptSummary = Schemas["SpeechAttemptSummary"];
export type SpeechProgress = Schemas["SpeechProgressOut"];
export type VoiceTurn = Schemas["TranscriptionOut"];

export const speechKeys = {
  consent: ["speech", "consent"] as const,
  sets: ["speech", "sets"] as const,
  set: (id: string) => ["speech", "set", id] as const,
  tasks: ["speech", "tasks"] as const,
  task: (id: string) => ["speech", "task", id] as const,
  attempt: (id: string) => ["speech", "attempt", id] as const,
  history: ["speech", "history"] as const,
  progress: ["speech", "progress"] as const,
};

export function useSpeechConsent() {
  return useQuery({
    queryKey: speechKeys.consent,
    queryFn: () => unwrap(browserApi().GET("/v1/speech/consent")),
  });
}

export function useSetSpeechConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ConsentIn"]) =>
      unwrap(browserApi().PUT("/v1/speech/consent", { body })),
    onSuccess: (data) => {
      queryClient.setQueryData(speechKeys.consent, data);
      void queryClient.invalidateQueries({ queryKey: speechKeys.history });
    },
  });
}

export function useSentenceSets() {
  return useQuery({
    queryKey: speechKeys.sets,
    queryFn: () => unwrap(browserApi().GET("/v1/speech/sets")),
    staleTime: 10 * 60_000,
  });
}

export function useSentenceSet(id: string) {
  return useQuery({
    queryKey: speechKeys.set(id),
    queryFn: () =>
      unwrap(browserApi().GET("/v1/speech/sets/{set_id}", { params: { path: { set_id: id } } })),
    staleTime: 10 * 60_000,
  });
}

export function useSpeakingTasks() {
  return useQuery({
    queryKey: speechKeys.tasks,
    queryFn: () => unwrap(browserApi().GET("/v1/speech/tasks")),
    staleTime: 10 * 60_000,
  });
}

export function useSpeakingTask(id: string) {
  return useQuery({
    queryKey: speechKeys.task(id),
    queryFn: () =>
      unwrap(browserApi().GET("/v1/speech/tasks/{task_id}", { params: { path: { task_id: id } } })),
    staleTime: 10 * 60_000,
  });
}

export function useSpeechAttempt(id: string) {
  return useQuery({
    queryKey: speechKeys.attempt(id),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/speech/attempts/{attempt_id}", {
          params: { path: { attempt_id: id } },
        }),
      ),
  });
}

export function useSpeechHistory() {
  return useQuery({
    queryKey: speechKeys.history,
    queryFn: () =>
      unwrap(browserApi().GET("/v1/speech/attempts", { params: { query: { limit: 20 } } })),
  });
}

export function useSpeechProgress() {
  return useQuery({
    queryKey: speechKeys.progress,
    queryFn: () => unwrap(browserApi().GET("/v1/speech/progress")),
  });
}

/** Recordings go up as multipart form data, in the field "audio". */
function audioForm(recording: Blob) {
  return () => {
    const form = new FormData();
    const type = recording.type.split(";")[0] || "audio/webm";
    const ext = type.split("/")[1]?.replace("x-", "") ?? "webm";
    form.append("audio", recording, `recording.${ext === "mp4" ? "m4a" : ext}`);
    return form;
  };
}

// The generated body type is a string ("binary"); the real body is the FormData built above.
const AUDIO_BODY = { audio: "" };

export function submitSentence(setId: string, index: number, recording: Blob) {
  return unwrap(
    browserApi().POST("/v1/speech/sets/{set_id}/sentences/{index}/attempts", {
      params: { path: { set_id: setId, index } },
      body: AUDIO_BODY,
      bodySerializer: audioForm(recording),
    }),
  );
}

export function submitTaskAnswer(taskId: string, recording: Blob) {
  return unwrap(
    browserApi().POST("/v1/speech/tasks/{task_id}/attempts", {
      params: { path: { task_id: taskId } },
      body: AUDIO_BODY,
      bodySerializer: audioForm(recording),
    }),
  );
}

export function transcribeVoiceTurn(recording: Blob) {
  return unwrap(
    browserApi().POST("/v1/speech/transcriptions", {
      body: AUDIO_BODY,
      bodySerializer: audioForm(recording),
    }),
  );
}

export async function fetchRecording(attemptId: string): Promise<Blob> {
  const blob = await unwrap(
    browserApi().GET("/v1/speech/attempts/{attempt_id}/recording", {
      params: { path: { attempt_id: attemptId } },
      parseAs: "blob",
    }),
  );
  return blob as Blob;
}

/** German text read aloud by the server's voice (cached there per text). */
export async function fetchSpeech(text: string): Promise<Blob> {
  const blob = await unwrap(
    browserApi().POST("/v1/speech/speak", { body: { text }, parseAs: "blob" }),
  );
  return blob as Blob;
}

export function useDeleteSpeechAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().DELETE("/v1/speech/attempts/{attempt_id}", {
          params: { path: { attempt_id: id } },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: speechKeys.history });
      void queryClient.invalidateQueries({ queryKey: speechKeys.progress });
    },
  });
}

// --- listening ---------------------------------------------------------------------------------

export type ListeningLesson = Schemas["ListeningLessonOut"];
export type LessonAudio = Schemas["AudioPublic"];
export type AudioProgress = Schemas["AudioProgressOut"];

export const listeningKeys = {
  lessons: ["listening", "lessons"] as const,
  progress: (ids: string[]) => ["listening", "progress", ids] as const,
};

export function useListeningLessons() {
  return useQuery({
    queryKey: listeningKeys.lessons,
    queryFn: () => unwrap(browserApi().GET("/v1/listening")),
  });
}

export function useAudioProgress(ids: string[]) {
  return useQuery({
    queryKey: listeningKeys.progress(ids),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/audio-progress", { params: { query: { asset_ids: ids.join(",") } } }),
      ),
    enabled: ids.length > 0,
  });
}

export function putAudioProgress(assetId: string, body: Schemas["AudioProgressIn"]) {
  return unwrap(
    browserApi().PUT("/v1/audio-progress/{asset_id}", {
      params: { path: { asset_id: assetId } },
      body,
    }),
  );
}

export function submitShadowing(assetId: string, index: number, recording: Blob) {
  return unwrap(
    browserApi().POST("/v1/speech/audio/{asset_id}/segments/{index}/attempts", {
      params: { path: { asset_id: assetId, index } },
      body: AUDIO_BODY,
      bodySerializer: audioForm(recording),
    }),
  );
}

// --- exams (docs/EXAMS.md) ---------------------------------------------------------------------

export type ExamBlueprint = Schemas["BlueprintOut"];
export type ExamPlan = Schemas["ExamPlanOut"];
export type ExamPlanInput = Schemas["ExamPlanIn"];
export type ExamPaper = Schemas["ExamPaperSummary"];
export type ExamAttempt = Schemas["ExamAttemptOut"];
export type ExamAttemptSummary = Schemas["ExamAttemptSummary"];
export type ExamBlock = Schemas["ExamBlockOut"];
export type PaperPart = Schemas["PaperPartOut"];
export type PaperItem = Schemas["PaperItemOut"];
export type ExamAudio = Schemas["ExamAudioOut"];
export type ExamResult = Schemas["ExamResultOut"];
export type ExamReadiness = Schemas["ExamReadinessOut"];
export type ExamCheckpoint = Schemas["CheckpointOut"];
export type ReportedResult = Schemas["ReportedResultOut"];

export const examKeys = {
  blueprints: ["exams", "blueprints"] as const,
  plan: ["exams", "plan"] as const,
  papers: (blueprint?: string) => ["exams", "papers", blueprint ?? "all"] as const,
  readiness: ["exams", "readiness"] as const,
  attempts: ["exams", "attempts"] as const,
  attempt: (id: string) => ["exams", "attempt", id] as const,
  checkpoints: ["exams", "checkpoints"] as const,
  results: ["exams", "results"] as const,
};

export function useExamBlueprints() {
  return useQuery({
    queryKey: examKeys.blueprints,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/blueprints")),
    staleTime: 5 * 60_000,
  });
}

export function useExamPlan() {
  return useQuery({
    queryKey: examKeys.plan,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/plan")),
  });
}

export function useSetExamPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ExamPlanInput) => unwrap(browserApi().PUT("/v1/exams/plan", { body })),
    onSuccess: (plan) => {
      queryClient.setQueryData(examKeys.plan, plan);
      void queryClient.invalidateQueries({ queryKey: examKeys.readiness });
      void queryClient.invalidateQueries({ queryKey: ["insights"] });
    },
  });
}

export function useExamPapers(blueprint?: string) {
  return useQuery({
    queryKey: examKeys.papers(blueprint),
    queryFn: () =>
      unwrap(browserApi().GET("/v1/exams/papers", { params: { query: { blueprint } } })),
  });
}

export function useExamReadiness() {
  return useQuery({
    queryKey: examKeys.readiness,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/readiness")),
  });
}

export function useExamAttempts() {
  return useQuery({
    queryKey: examKeys.attempts,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/attempts")),
  });
}

export function useExamAttempt(id: string) {
  return useQuery({
    queryKey: examKeys.attempt(id),
    queryFn: () =>
      unwrap(
        browserApi().GET("/v1/exams/attempts/{attempt_id}", {
          params: { path: { attempt_id: id } },
        }),
      ),
  });
}

export function startExamAttempt(body: Schemas["ExamAttemptCreate"]) {
  return unwrap(browserApi().POST("/v1/exams/attempts", { body }));
}

export function startExamBlock(attemptId: string, blockKey: string) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/start", {
      params: { path: { attempt_id: attemptId, block_key: blockKey } },
    }),
  );
}

export function saveExamAnswers(
  attemptId: string,
  blockKey: string,
  body: Schemas["ExamAnswersIn"],
) {
  return unwrap(
    browserApi().PUT("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/answers", {
      params: { path: { attempt_id: attemptId, block_key: blockKey } },
      body,
    }),
  );
}

export function submitExamBlock(attemptId: string, blockKey: string) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/submit", {
      params: { path: { attempt_id: attemptId, block_key: blockKey } },
    }),
  );
}

export function playExamAudio(attemptId: string, audioId: string) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/plays", {
      params: { path: { attempt_id: attemptId } },
      body: { audio_id: audioId },
    }),
  );
}

export function submitExamSpeaking(attemptId: string, partKey: string, recording: Blob) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/speaking/{part_key}", {
      params: { path: { attempt_id: attemptId, part_key: partKey } },
      body: AUDIO_BODY,
      bodySerializer: audioForm(recording),
    }),
  );
}

export function rescoreExamAttempt(attemptId: string) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/rescore", {
      params: { path: { attempt_id: attemptId } },
    }),
  );
}

export function abandonExamAttempt(attemptId: string) {
  return unwrap(
    browserApi().POST("/v1/exams/attempts/{attempt_id}/abandon", {
      params: { path: { attempt_id: attemptId } },
    }),
  );
}

export function useExamCheckpoints() {
  return useQuery({
    queryKey: examKeys.checkpoints,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/checkpoints")),
  });
}

export function useRequestCheckpoint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["CheckpointIn"]) =>
      unwrap(browserApi().POST("/v1/exams/checkpoints", { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: examKeys.checkpoints }),
  });
}

export function useCancelCheckpoint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().POST("/v1/exams/checkpoints/{checkpoint_id}/cancel", {
          params: { path: { checkpoint_id: id } },
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: examKeys.checkpoints }),
  });
}

export function useReportedResults() {
  return useQuery({
    queryKey: examKeys.results,
    queryFn: () => unwrap(browserApi().GET("/v1/exams/results")),
  });
}

export function useResultConsent() {
  return useQuery({
    queryKey: ["exams", "results", "consent"],
    queryFn: () => unwrap(browserApi().GET("/v1/exams/results/consent")),
    staleTime: Infinity,
  });
}

export function useReportResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ResultReportIn"]) =>
      unwrap(browserApi().POST("/v1/exams/results", { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: examKeys.results }),
  });
}

export function useDeleteResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        browserApi().DELETE("/v1/exams/results/{result_id}", {
          params: { path: { result_id: id } },
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: examKeys.results }),
  });
}

// --- daily goal, streak, XP, milestones and reminders (docs/MOTIVATION.md) --------------------

export type Motivation = Schemas["MotivationOut"];
export type ReminderSettings = Schemas["ReminderSettingsIO"];
export type Achievement = Schemas["AchievementOut"];
export type EarnedAchievement = Schemas["EarnedAchievementOut"];

export const motivationKeys = {
  summary: ["motivation"] as const,
  reminders: ["motivation", "reminders"] as const,
  catalogue: ["achievements", "catalogue"] as const,
  earned: ["achievements", "earned"] as const,
};

/** Worked out by the server from completed work; refreshed whenever the learner comes back. */
export function useMotivation() {
  return useQuery({
    queryKey: motivationKeys.summary,
    queryFn: () => unwrap(browserApi().GET("/v1/me/motivation")),
    refetchOnWindowFocus: true,
  });
}

export function useReminderSettings() {
  return useQuery({
    queryKey: motivationKeys.reminders,
    queryFn: () => unwrap(browserApi().GET("/v1/me/reminder-settings")),
  });
}

export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReminderSettings) =>
      unwrap(browserApi().PUT("/v1/me/reminder-settings", { body })),
    onSuccess: (saved) => queryClient.setQueryData(motivationKeys.reminders, saved),
  });
}

export function useFewerReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(browserApi().POST("/v1/me/reminder-settings/fewer")),
    onSuccess: (saved) => queryClient.setQueryData(motivationKeys.reminders, saved),
  });
}

export function useAchievementCatalogue() {
  return useQuery({
    queryKey: motivationKeys.catalogue,
    queryFn: () =>
      unwrap(browserApi().GET("/v1/achievements", { params: { query: { limit: 100 } } })),
    staleTime: 10 * 60_000,
  });
}

export function useEarnedAchievements() {
  return useQuery({
    queryKey: motivationKeys.earned,
    queryFn: () => unwrap(browserApi().GET("/v1/me/achievements")),
  });
}

// --- reports on AI answers (docs/OPERATIONS.md) ------------------------------------------------

export type ReportIn = Schemas["ReportIn"];

export function useReportAnswer() {
  return useMutation({
    mutationFn: (body: ReportIn) => unwrap(browserApi().POST("/v1/reports", { body })),
  });
}

// --- GraphRAG German Knowledge Graph -----------------------------------------------------------

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  german_term: string;
  level: string;
  kind: string;
  summary: string;
  score: number;
  hop: number;
}

export interface KnowledgeGraphEdge {
  source: string;
  target: string;
  relation: string;
  note: string;
}

export interface KnowledgeGraphVocabMatch {
  lemma: string;
  article: string | null;
  plural: string | null;
  part_of_speech: string;
  level: string;
  meaning: string;
  example_de: string;
  example_en: string;
}

export interface KnowledgeGraphResponse {
  query: string;
  total_ontology_nodes: number;
  total_ontology_edges: number;
  total_vocabulary_count: number;
  total_grammar_topics_count: number;
  nodes: KnowledgeGraphNode[];
  edges: KnowledgeGraphEdge[];
  vocabulary: KnowledgeGraphVocabMatch[];
  grounding_summary: string;
}

export function useKnowledgeGraph(query: string) {
  return useQuery({
    queryKey: ["tutor", "knowledge-graph", query],
    queryFn: ({ signal }) => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      const qs = params.toString();
      return browserFetchJson<KnowledgeGraphResponse>(
        `/v1/ai/tutor/knowledge-graph${qs ? `?${qs}` : ""}`,
        signal,
      );
    },
    staleTime: 2 * 60_000,
    retry: false,
  });
}
