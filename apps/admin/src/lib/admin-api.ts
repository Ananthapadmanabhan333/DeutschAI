"use client";

import { ApiError, isProblemDetails, type components } from "@deutschai/api-client";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import { readPublicEnv } from "./env";
import { createSupabaseBrowserClient } from "./supabase/client";

export type Schemas = components["schemas"];
export type Me = Schemas["MeOut"];
export type Course = Schemas["CourseOut"];
export type Chapter = Schemas["ModuleOut"];
export type Lesson = Schemas["LessonOut"];
export type Block = Schemas["LessonContentOut"];
export type Exercise = Schemas["ExerciseOut"];
export type Question = Schemas["QuestionOut"];
export type GrammarTopic = Schemas["GrammarTopicOut"];
export type Word = Schemas["VocabularyOut"];
export type AudioAsset = Schemas["AudioAssetOut"];
export type ExamPaper = Schemas["ExamPaperOut"];
export type ExamBlueprint = Schemas["BlueprintOut"];
export type Checkpoint = Schemas["CheckpointAdminOut"];
export type ReportedResult = Schemas["ReportedResultAdminOut"];
export type Calibration = Schemas["CalibrationOut"];

/** The admin content collections, as in /v1/admin/content/{type}. */
export type ContentType =
  | "courses"
  | "modules"
  | "lessons"
  | "lesson-contents"
  | "grammar-topics"
  | "vocabulary"
  | "exercises"
  | "questions"
  | "audio"
  | "exam-papers";

export const PUBLISHABLE: ContentType[] = [
  "courses",
  "modules",
  "lessons",
  "grammar-topics",
  "vocabulary",
  "exercises",
  "audio",
  "exam-papers",
];

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

/**
 * Calls the API with the signed-in staff member's token; throws ApiError on failure.
 * A FormData body is sent as multipart (file uploads); anything else as JSON.
 */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const supabase = createSupabaseBrowserClient();
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  let response: Response;
  try {
    response = await fetch(`${readPublicEnv().apiUrl.replace(/\/+$/, "")}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({
      type: "about:blank",
      title: "Can't reach the DeutschAI API. Check your connection and try again.",
      status: 0,
      code: "network_error",
      correlation_id: null,
    });
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isProblemDetails(data)) throw new ApiError(data);
    throw new ApiError({
      type: "about:blank",
      title: "Something went wrong. Try again.",
      status: response.status,
      code: "http_error",
      correlation_id: response.headers.get("x-request-id"),
    });
  }
  return data as T;
}

const base = (type: ContentType) => `/v1/admin/content/${type}`;

function query(params: Record<string, string | number | boolean | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => request<Me>("GET", "/v1/me"),
    staleTime: 60_000,
  });
}

export interface ListParams {
  parent_id?: string;
  status?: string;
  awaiting_review?: boolean;
  q?: string;
  limit?: number;
}

export function useList<T>(type: ContentType, params: ListParams = {}, enabled = true) {
  return useQuery({
    queryKey: [type, "list", params],
    queryFn: () => request<Page<T>>("GET", `${base(type)}${query({ limit: 100, ...params })}`),
    enabled,
  });
}

export function useItem<T>(type: ContentType, id: string | undefined) {
  return useQuery({
    queryKey: [type, "item", id],
    queryFn: () => request<T>("GET", `${base(type)}/${id}`),
    enabled: Boolean(id),
  });
}

/** Create, update, delete and lifecycle actions; each refreshes every cached content list. */
export function useContentMutation<TBody, TResult>(
  method: "POST" | "PATCH" | "DELETE",
  pathFor: (body: TBody) => string,
  invalidate: QueryKey[] = [],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) =>
      request<TResult>(method, pathFor(body), method === "DELETE" ? undefined : body),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      for (const key of invalidate) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export const paths = {
  list: base,
  item: (type: ContentType, id: string) => `${base(type)}/${id}`,
  action: (type: ContentType, id: string, action: "submit" | "publish" | "archive") =>
    `${base(type)}/${id}/${action}`,
};

export function useCreate<TBody, TResult = unknown>(type: ContentType) {
  return useContentMutation<TBody, TResult>("POST", () => base(type));
}

export function useUpdate<TBody, TResult = unknown>(type: ContentType, id: string) {
  return useContentMutation<TBody, TResult>("PATCH", () => `${base(type)}/${id}`);
}

export function useRemove(type: ContentType) {
  return useContentMutation<string, void>("DELETE", (id) => `${base(type)}/${id}`);
}

export type LifecycleAction = "submit" | "publish" | "archive";

/** Submit for review (editors), publish with a review note (reviewers), archive (reviewers). */
export function useLifecycle(type: ContentType, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, note }: { action: LifecycleAction; note?: string }) =>
      request<unknown>(
        "POST",
        paths.action(type, id, action),
        action === "publish" ? { note: note?.trim() || null } : undefined,
      ),
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

export const can = (me: Me | undefined, permission: string) =>
  Boolean(me?.permissions.includes(permission as never));

// --- Recordings ---------------------------------------------------------------------------------

const AUDIO = "/v1/admin/content/audio";

/** Uploads a new recording (a draft until reviewed); the API reads its length and checksum. */
export function useUploadAudio() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ file, title, level }: { file: File; title: string; level: string }) => {
      const body = new FormData();
      body.set("file", file);
      body.set("title", title);
      body.set("cefr_level", level);
      return request<AudioAsset>("POST", `${AUDIO}/upload`, body);
    },
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

/** Attaches the file to a script, or replaces a draft's file. */
export function useReplaceAudioFile(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const body = new FormData();
      body.set("file", file);
      return request<AudioAsset>("POST", `${AUDIO}/${id}/file`, body);
    },
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

/** Fills the transcript and segments from speech recognition, for an editor to check. */
export function useDraftTranscript(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => request<AudioAsset>("POST", `${AUDIO}/${id}/draft-transcript`),
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

/** A signed link to play a recording, drafts included. Keyed by checksum so a new file reloads. */
export function useAudioLink(asset: Pick<AudioAsset, "id" | "sha256"> | undefined) {
  return useQuery({
    queryKey: ["audio", "link", asset?.id, asset?.sha256],
    queryFn: async () => {
      const link = await request<{ url: string; expires_at: string }>(
        "GET",
        `${AUDIO}/${asset!.id}/link`,
      );
      return `${readPublicEnv().apiUrl.replace(/\/+$/, "")}${link.url}`;
    },
    enabled: Boolean(asset?.sha256),
    staleTime: 60 * 60_000,
  });
}

// --- Exams (docs/EXAMS.md) ----------------------------------------------------------------------

export function useExamBlueprints() {
  return useQuery({
    queryKey: ["exams", "blueprints"],
    queryFn: () => request<ExamBlueprint[]>("GET", "/v1/exams/blueprints"),
    staleTime: 5 * 60_000,
  });
}

export function useCheckpoints(status?: string, enabled = true) {
  return useQuery({
    queryKey: ["exams", "checkpoints", status ?? "all"],
    queryFn: () => request<Checkpoint[]>("GET", `/v1/admin/exams/checkpoints${query({ status })}`),
    enabled,
  });
}

function useExamAction<TBody, TResult>(method: "POST", pathFor: (body: TBody) => string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) => request<TResult>(method, pathFor(body), body),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["exams"] }),
  });
}

export function useScheduleCheckpoint(id: string) {
  return useExamAction<Schemas["CheckpointScheduleIn"], Checkpoint>(
    "POST",
    () => `/v1/admin/exams/checkpoints/${id}/schedule`,
  );
}

export function useReportCheckpoint(id: string) {
  return useExamAction<Schemas["CheckpointReportIn"], Checkpoint>(
    "POST",
    () => `/v1/admin/exams/checkpoints/${id}/report`,
  );
}

export function useCancelCheckpoint(id: string) {
  return useExamAction<Record<string, never>, Checkpoint>(
    "POST",
    () => `/v1/admin/exams/checkpoints/${id}/cancel`,
  );
}

export function useReportedResults(verification?: string, enabled = true) {
  return useQuery({
    queryKey: ["exams", "results", verification ?? "all"],
    queryFn: () =>
      request<ReportedResult[]>("GET", `/v1/admin/exams/results${query({ verification })}`),
    enabled,
  });
}

export function useVerifyResult(id: string) {
  return useExamAction<Schemas["ResultVerifyIn"], ReportedResult>(
    "POST",
    () => `/v1/admin/exams/results/${id}/verify`,
  );
}

export function useCalibration(enabled = true) {
  return useQuery({
    queryKey: ["exams", "calibration"],
    queryFn: () => request<Calibration[]>("GET", "/v1/admin/exams/calibration"),
    enabled,
  });
}

export function useRunCalibration() {
  return useExamAction<Record<string, never>, Calibration[]>(
    "POST",
    () => "/v1/admin/exams/calibration/run",
  );
}
