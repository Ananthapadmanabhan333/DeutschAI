import { unwrap, type components } from "@deutschai/api-client";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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

export function useLesson(id: string) {
  return useQuery({
    queryKey: ["lesson", id],
    queryFn: () =>
      unwrap(client().GET("/v1/lessons/{lesson_id}", { params: { path: { lesson_id: id } } })),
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
