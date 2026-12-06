import { unwrap, type components } from "@deutschai/api-client";
import {
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api } from "./api";
import { useAuth } from "./auth";

export type Schemas = components["schemas"];
export type Me = Schemas["MeOut"];
export type CefrLevel = Schemas["CefrLevel"];
export type Mistake = Schemas["MistakeOut"];
export type MistakeCategory = Schemas["ErrorCategory"];
export type Notification = Schemas["NotificationOut"];

function client() {
  if (!api)
    throw new Error("The app isn't connected to the DeutschAI API. Set EXPO_PUBLIC_API_URL.");
  return api;
}

export function useMe() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["me", session?.user.id],
    queryFn: () => unwrap(client().GET("/v1/me")),
    enabled: Boolean(session),
    staleTime: 60_000,
  });
}

export function useSaveProfile() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: (body: Schemas["ProfileIn"]) => unwrap(client().PUT("/v1/me/profile", { body })),
    onSuccess: (profile) =>
      queryClient.setQueryData<Me>(["me", session?.user.id], (me) =>
        me ? { ...me, profile } : me,
      ),
  });
}

export function useCourses(level?: CefrLevel, limit = 20) {
  return useQuery({
    queryKey: ["courses", level ?? "all", limit],
    queryFn: () => unwrap(client().GET("/v1/courses", { params: { query: { level, limit } } })),
  });
}

export function useCourse(id: string) {
  return useQuery({
    queryKey: ["course", id],
    queryFn: () =>
      unwrap(client().GET("/v1/courses/{course_id}", { params: { path: { course_id: id } } })),
  });
}

/** Several courses with their lessons, sharing `useCourse`'s cache (the learning map). */
export function useCourseDetails(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: ["course", id],
      queryFn: () =>
        unwrap(client().GET("/v1/courses/{course_id}", { params: { path: { course_id: id } } })),
    })),
  });
}

export function useLessonProgress() {
  return useQuery({
    queryKey: ["progress"],
    queryFn: () =>
      unwrap(client().GET("/v1/progress/lessons", { params: { query: { limit: 100 } } })),
  });
}

export function useMistakeSummary() {
  return useQuery({
    queryKey: ["mistakes", "summary"],
    queryFn: () => unwrap(client().GET("/v1/mistakes/summary")),
  });
}

export function useMistakes(filters: { category?: MistakeCategory; unresolved?: boolean }) {
  return useInfiniteQuery({
    queryKey: ["mistakes", filters],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        client().GET("/v1/mistakes", {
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
        client().POST("/v1/mistakes/{mistake_id}/resolve", {
          params: { path: { mistake_id: id } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["mistakes"] }),
  });
}

export function useNotifications(unread: boolean) {
  return useInfiniteQuery({
    queryKey: ["notifications", unread ? "unread" : "all"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        client().GET("/v1/notifications", {
          params: { query: { unread: unread || undefined, cursor: pageParam, limit: 20 } },
        }),
      ),
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: () =>
      unwrap(client().GET("/v1/notifications", { params: { query: { unread: true, limit: 20 } } })),
    select: (page) => ({ count: page.items.length, more: Boolean(page.next_cursor) }),
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(
        client().POST("/v1/notifications/{notification_id}/read", {
          params: { path: { notification_id: id } },
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(client().POST("/v1/notifications/read-all")),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });
}

// --- learning engine ------------------------------------------------------------------------

export type Lesson = Schemas["LessonDetail"];
export type QuestionPublic = Schemas["QuestionPublic"];
export type Attempt = Schemas["AttemptOut"];
export type AnswerResult = Schemas["AnswerResult"];
export type Word = Schemas["VocabularyPublic"];
export type Card = Schemas["CardOut"];
export type CardResult = Schemas["CardResult"];

/** The device's time zone, so "today" in review stats matches the learner's day. */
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
      unwrap(client().GET("/v1/lessons/{lesson_id}", { params: { path: { lesson_id: id } } })),
    enabled: enabled && Boolean(id),
  });
}

export function useExercise(id: string) {
  return useQuery({
    queryKey: ["exercise", id],
    queryFn: () =>
      unwrap(
        client().GET("/v1/exercises/{exercise_id}", { params: { path: { exercise_id: id } } }),
      ),
    staleTime: 5 * 60_000,
  });
}

/** Starts an attempt, or returns the unfinished one so the learner can resume. */
export function startAttempt(exerciseId: string) {
  return unwrap(
    client().POST("/v1/exercises/{exercise_id}/attempts", {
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
    client().POST("/v1/attempts/{attempt_id}/answers", {
      params: { path: { attempt_id: attemptId } },
      body: { question_id: questionId, response },
    }),
  );
}

export function submitAttempt(attemptId: string) {
  return unwrap(
    client().POST("/v1/attempts/{attempt_id}/submit", {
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
        client().POST("/v1/lessons/{lesson_id}/complete", {
          params: { path: { lesson_id: lessonId } },
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["progress"] });
      void queryClient.invalidateQueries({ queryKey: ["review"] });
    },
  });
}

export function useReviewStats() {
  return useQuery({
    queryKey: ["review", "stats"],
    queryFn: () =>
      unwrap(client().GET("/v1/review/stats", { params: { query: { tz: timeZone() } } })),
  });
}

export function useReviewQueue(kind?: Card["kind"]) {
  return useQuery({
    queryKey: ["review", "queue", kind ?? "all"],
    queryFn: () =>
      unwrap(client().GET("/v1/review/queue", { params: { query: { kind, limit: 50 } } })),
    refetchOnWindowFocus: false,
  });
}

export function answerCard(
  cardId: string,
  body: { rating?: Schemas["Rating"]; article?: Schemas["Article"] },
) {
  return unwrap(
    client().POST("/v1/review/cards/{card_id}/answer", {
      params: { path: { card_id: cardId } },
      body,
    }),
  );
}

// --- grammar, vocabulary, history ------------------------------------------------------------

export type GrammarTopic = Schemas["GrammarTopicPublic"];

export function useGrammarTopics(level?: CefrLevel) {
  return useQuery({
    queryKey: ["grammar", level ?? "all"],
    queryFn: () =>
      unwrap(client().GET("/v1/grammar-topics", { params: { query: { level, limit: 100 } } })),
  });
}

export function useGrammarTopic(id: string) {
  return useQuery({
    queryKey: ["grammar", "topic", id],
    queryFn: () =>
      unwrap(client().GET("/v1/grammar-topics/{topic_id}", { params: { path: { topic_id: id } } })),
  });
}

export function useVocabulary(q: string, level?: CefrLevel) {
  return useQuery({
    queryKey: ["vocabulary", q, level ?? "all"],
    queryFn: () =>
      unwrap(
        client().GET("/v1/vocabulary", {
          params: { query: { q: q || undefined, level, limit: 50 } },
        }),
      ),
  });
}

export function useAddCards() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      unwrap(client().POST("/v1/review/cards", { body: { vocabulary_item_ids: ids } })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["review"] }),
  });
}

export function useHistory(days = 30) {
  return useQuery({
    queryKey: ["history", days],
    queryFn: () =>
      unwrap(client().GET("/v1/history", { params: { query: { tz: timeZone(), days } } })),
  });
}

// --- insights and practice -------------------------------------------------------------------

export function useInsights() {
  return useQuery({
    queryKey: ["insights"],
    queryFn: () => unwrap(client().GET("/v1/insights")),
  });
}

export function useRecommendations() {
  return useQuery({
    queryKey: ["insights", "recommendations"],
    queryFn: () => unwrap(client().GET("/v1/insights/recommendations")),
  });
}

export function startPractice(topicId?: string | null) {
  return unwrap(
    client().POST("/v1/practice-sessions", { body: { topic_id: topicId ?? undefined } }),
  );
}

export function answerPractice(
  sessionId: string,
  itemId: string,
  response: Record<string, unknown>,
) {
  return unwrap(
    client().POST("/v1/practice-sessions/{session_id}/items/{item_id}/answer", {
      params: { path: { session_id: sessionId, item_id: itemId } },
      body: { response },
    }),
  );
}

// --- tutor -------------------------------------------------------------------------------------

export type ToolResult = Schemas["ToolResultOut"];
export type TutorMessage = Schemas["MessageOut"];

export function useScenarios() {
  return useQuery({
    queryKey: ["tutor", "scenarios"],
    queryFn: () => unwrap(client().GET("/v1/ai/scenarios")),
    staleTime: 60 * 60_000,
  });
}

export function correctText(text: string) {
  return unwrap(client().POST("/v1/ai/tutor/correct", { body: { text, conversation_id: null } }));
}

export function explainGrammar(question: string) {
  return unwrap(
    client().POST("/v1/ai/tutor/explain-grammar", { body: { question, conversation_id: null } }),
  );
}

export function translate(text: string, direction: "to_german" | "from_german") {
  return unwrap(
    client().POST("/v1/ai/tutor/translate", {
      body: { text, direction, conversation_id: null },
    }),
  );
}

export function startConversation(scenario: string) {
  return unwrap(
    client().POST("/v1/ai/conversations", { body: { mode: "role_play", scenario_code: scenario } }),
  );
}

export function useConversationMessages(id: string) {
  return useQuery({
    queryKey: ["tutor", "messages", id],
    queryFn: () =>
      unwrap(
        client().GET("/v1/ai/conversations/{conversation_id}/messages", {
          params: { path: { conversation_id: id }, query: { limit: 100 } },
        }),
      ),
  });
}

// --- writing ---------------------------------------------------------------------------------

export type WritingTask = Schemas["WritingTaskOut"];
export type WritingSubmission = Schemas["SubmissionOut"];

export function useWritingTasks() {
  return useQuery({
    queryKey: ["writing", "tasks"],
    queryFn: () => unwrap(client().GET("/v1/writing/tasks")),
    staleTime: 10 * 60_000,
  });
}

export function submitWriting(taskId: string, text: string) {
  return unwrap(
    client().POST("/v1/writing/submissions", {
      body: { task_id: taskId, text, text_type: null, parent_id: null },
    }),
  );
}

export function useWritingSubmission(id: string) {
  return useQuery({
    queryKey: ["writing", "submission", id],
    queryFn: () =>
      unwrap(
        client().GET("/v1/writing/submissions/{submission_id}", {
          params: { path: { submission_id: id } },
        }),
      ),
  });
}

// --- speaking --------------------------------------------------------------------------------

export type SentenceSet = Schemas["SentenceSetOut"];
export type SpeakingTask = Schemas["SpeakingTaskOut"];
export type SpeechAttempt = Schemas["SpeechAttemptOut"];

export function useSpeechConsent() {
  return useQuery({
    queryKey: ["speech", "consent"],
    queryFn: () => unwrap(client().GET("/v1/speech/consent")),
  });
}

export function useSetSpeechConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ConsentIn"]) =>
      unwrap(client().PUT("/v1/speech/consent", { body })),
    onSuccess: (consent) => queryClient.setQueryData(["speech", "consent"], consent),
  });
}

export function useSentenceSets() {
  return useQuery({
    queryKey: ["speech", "sets"],
    queryFn: () => unwrap(client().GET("/v1/speech/sets")),
    staleTime: 10 * 60_000,
  });
}

export function useSpeakingTasks() {
  return useQuery({
    queryKey: ["speech", "tasks"],
    queryFn: () => unwrap(client().GET("/v1/speech/tasks")),
    staleTime: 10 * 60_000,
  });
}

/** Recordings go up as multipart form data in the field "audio" (a file on the phone). */
export function recordingForm(uri: string) {
  return () => {
    const form = new FormData();
    const ext = uri.split(".").pop()?.toLowerCase() ?? "m4a";
    const type = ext === "webm" ? "audio/webm" : ext === "wav" ? "audio/wav" : "audio/mp4";
    // React Native's FormData takes a file as {uri, name, type}.
    form.append("audio", { uri, name: `recording.${ext}`, type } as unknown as Blob);
    return form;
  };
}

const AUDIO_BODY = { audio: "" };

export function submitSentence(setId: string, index: number, uri: string) {
  return unwrap(
    client().POST("/v1/speech/sets/{set_id}/sentences/{index}/attempts", {
      params: { path: { set_id: setId, index } },
      body: AUDIO_BODY,
      bodySerializer: recordingForm(uri),
    }),
  );
}

export function submitTaskAnswer(taskId: string, uri: string) {
  return unwrap(
    client().POST("/v1/speech/tasks/{task_id}/attempts", {
      params: { path: { task_id: taskId } },
      body: AUDIO_BODY,
      bodySerializer: recordingForm(uri),
    }),
  );
}

// --- listening -------------------------------------------------------------------------------

export function useListeningLessons() {
  return useQuery({
    queryKey: ["listening", "lessons"],
    queryFn: () => unwrap(client().GET("/v1/listening")),
  });
}

// --- exams -----------------------------------------------------------------------------------

export type ExamBlueprint = Schemas["BlueprintOut"];
export type ExamAttempt = Schemas["ExamAttemptOut"];
export type ExamBlock = Schemas["ExamBlockOut"];
export type PaperPart = Schemas["PaperPartOut"];
export type PaperItem = Schemas["PaperItemOut"];
export type ExamAudio = Schemas["ExamAudioOut"];

export function useExamBlueprints() {
  return useQuery({
    queryKey: ["exams", "blueprints"],
    queryFn: () => unwrap(client().GET("/v1/exams/blueprints")),
    staleTime: 10 * 60_000,
  });
}

export function useExamPlan() {
  return useQuery({
    queryKey: ["exams", "plan"],
    queryFn: () => unwrap(client().GET("/v1/exams/plan")),
  });
}

export function useSetExamPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["ExamPlanIn"]) => unwrap(client().PUT("/v1/exams/plan", { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["exams"] }),
  });
}

export function useExamReadiness() {
  return useQuery({
    queryKey: ["exams", "readiness"],
    queryFn: () => unwrap(client().GET("/v1/exams/readiness")),
  });
}

export function useExamPapers(blueprint?: string) {
  return useQuery({
    queryKey: ["exams", "papers", blueprint ?? "all"],
    queryFn: () => unwrap(client().GET("/v1/exams/papers", { params: { query: { blueprint } } })),
  });
}

export function useExamAttempt(id: string) {
  return useQuery({
    queryKey: ["exams", "attempt", id],
    queryFn: () =>
      unwrap(
        client().GET("/v1/exams/attempts/{attempt_id}", { params: { path: { attempt_id: id } } }),
      ),
  });
}

export function startExamAttempt(body: Schemas["ExamAttemptCreate"]) {
  return unwrap(client().POST("/v1/exams/attempts", { body }));
}

export function startExamBlock(attemptId: string, blockKey: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/start", {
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
    client().PUT("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/answers", {
      params: { path: { attempt_id: attemptId, block_key: blockKey } },
      body,
    }),
  );
}

export function submitExamBlock(attemptId: string, blockKey: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/blocks/{block_key}/submit", {
      params: { path: { attempt_id: attemptId, block_key: blockKey } },
    }),
  );
}

export function playExamAudio(attemptId: string, audioId: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/plays", {
      params: { path: { attempt_id: attemptId } },
      body: { audio_id: audioId },
    }),
  );
}

export function submitExamSpeaking(attemptId: string, partKey: string, uri: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/speaking/{part_key}", {
      params: { path: { attempt_id: attemptId, part_key: partKey } },
      body: AUDIO_BODY,
      bodySerializer: recordingForm(uri),
    }),
  );
}

export function rescoreExam(attemptId: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/rescore", {
      params: { path: { attempt_id: attemptId } },
    }),
  );
}

export function abandonExamAttempt(attemptId: string) {
  return unwrap(
    client().POST("/v1/exams/attempts/{attempt_id}/abandon", {
      params: { path: { attempt_id: attemptId } },
    }),
  );
}

// --- daily goal, streak, XP, milestones and reminders (docs/MOTIVATION.md) --------------------

export type Motivation = Schemas["MotivationOut"];
export type ReminderSettings = Schemas["ReminderSettingsIO"];

export function useMotivation() {
  return useQuery({
    queryKey: ["motivation"],
    queryFn: () => unwrap(client().GET("/v1/me/motivation")),
  });
}

export function useReminderSettings() {
  return useQuery({
    queryKey: ["motivation", "reminders"],
    queryFn: () => unwrap(client().GET("/v1/me/reminder-settings")),
  });
}

export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReminderSettings) =>
      unwrap(client().PUT("/v1/me/reminder-settings", { body })),
    onSuccess: (saved) => queryClient.setQueryData(["motivation", "reminders"], saved),
  });
}

export function useFewerReminders() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(client().POST("/v1/me/reminder-settings/fewer")),
    onSuccess: (saved) => queryClient.setQueryData(["motivation", "reminders"], saved),
  });
}

export function useAchievementCatalogue() {
  return useQuery({
    queryKey: ["achievements", "catalogue"],
    queryFn: () => unwrap(client().GET("/v1/achievements", { params: { query: { limit: 100 } } })),
    staleTime: 10 * 60_000,
  });
}

export function useEarnedAchievements() {
  return useQuery({
    queryKey: ["achievements", "earned"],
    queryFn: () => unwrap(client().GET("/v1/me/achievements")),
  });
}

// --- reports on AI answers (docs/OPERATIONS.md) ------------------------------------------------

export type ReportIn = Schemas["ReportIn"];

export function reportAnswer(body: ReportIn) {
  return unwrap(client().POST("/v1/reports", { body }));
}

// --- plan and usage (docs/BILLING.md) -----------------------------------------------------

export type BillingAccount = Schemas["AccountOut"];

export function useBillingAccount() {
  return useQuery({
    queryKey: ["billing", "account"],
    queryFn: () => unwrap(client().GET("/v1/billing/account")),
  });
}

// --- analytics consent and the weekly summary (docs/ANALYTICS.md) --------------------------

export type WeeklySummary = Schemas["WeeklySummaryOut"];

export function useAnalyticsConsent(enabled = true) {
  return useQuery({
    queryKey: ["analytics", "consent"],
    queryFn: () => unwrap(client().GET("/v1/me/analytics-consent")),
    staleTime: 10 * 60_000,
    enabled,
  });
}

export function useSetAnalyticsConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (granted: boolean) =>
      unwrap(client().PUT("/v1/me/analytics-consent", { body: { granted } })),
    onSuccess: (consent) => queryClient.setQueryData(["analytics", "consent"], consent),
  });
}

export function useWeeklySummary(which: "last" | "current") {
  return useQuery({
    queryKey: ["weekly-summary", which],
    queryFn: () =>
      unwrap(client().GET("/v1/me/weekly-summary", { params: { query: { week: which } } })),
  });
}
